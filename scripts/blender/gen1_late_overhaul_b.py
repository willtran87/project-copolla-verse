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
    """Iconic architectural low-poly origami Gen-1 Porygon in vibrant coral-pink & cyan-blue:
    clean chamfered flat-planed geometry (~1,700-2,100 tris) with zero overlapping seams,
    angular faceted pink head & swept crown, sharp cyan duck-beak below Joe's face,
    sharp V-prow pink torso with cyan underbelly, bold angled cyan delta wing-plates,
    tilted cyan wedge-feet, and sharp chamfered cyan prism tail.
    """
    head_c = (0.0, -0.045, 0.725)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#ef597d",
            "pink_hi": "#ff87a4",
            "pink_dk": "#bc3758",
            "cyan": "#32c6da",
            "cyan_hi": "#6ae7f7",
            "cyan_dk": "#1b92a6",
        },
        face_mode="flush",
        flush_c=(0.0, -0.180, 0.724),
        flush_r=(0.120, 0.015, 0.105),
        flush_scale=(0.84, 0.80),
        flush_tag="head",
        flush_rim="pink_dk",
        flush_rim_width=0.008,
        flush_protrude=0.006,
    )

    def _pory_ring(pts_2d, z_val, y_off=0.0, sx=1.0, sy=1.0):
        return [Vector((x * sx, y * sy + y_off, z_val)) for (x, y) in pts_2d]

    # 1. Razor-sharp architectural polygonal pink head (straight planar origami slopes, NO curved dome!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        hy, hz = head_c[1], head_c[2]
        # Crisp octagonal origami cross-section with chamfered corners
        h_prof = [
            (-0.124, -0.146), (0.0, -0.148), (0.124, -0.146),
            (0.165, -0.115), (0.232, -0.025), (0.235, 0.030),
            (0.205, 0.135), (0.145, 0.215), (0.065, 0.265),
            (-0.065, 0.265), (-0.145, 0.215), (-0.205, 0.135),
            (-0.235, 0.030), (-0.232, -0.025), (-0.165, -0.115),
        ]
        # Straight-edged architectural planes: flat jaw bevel -> vertical face wall -> angled brow plane -> flat slanted crown!
        head_rings = [
            _pory_ring(h_prof, hz - 0.132, hy, 0.78, 0.80),
            _pory_ring(h_prof, hz - 0.088, hy - 0.002, 1.00, 1.00),
            _pory_ring(h_prof, hz + 0.082, hy + 0.004, 1.02, 1.02),
            _pory_ring(h_prof, hz + 0.168, hy + 0.065, 0.78, 0.86),
            _pory_ring(h_prof, hz + 0.215, hy + 0.135, 0.44, 0.56),
        ]
        body.loft(
            head_rings,
            lambda k, i: "pink_hi" if k >= 3 else ("pink_dk" if (k == 0 or i in (7, 8, 9)) else "pink"),
            cap_start="pink_dk",
            cap_end="pink_hi",
        )
        # Bold swept-back origami dorsal crown prism (extending sharply backward from forehead ridge)
        crest_rings = [
            [
                Vector((-0.115, hy - 0.045, hz + 0.095)), Vector((0.115, hy - 0.045, hz + 0.095)),
                Vector((0.095, hy + 0.075, hz + 0.205)), Vector((0.0, hy + 0.105, hz + 0.235)),
                Vector((-0.095, hy + 0.075, hz + 0.205)),
            ],
            [
                Vector((-0.088, hy + 0.115, hz + 0.095)), Vector((0.088, hy + 0.115, hz + 0.095)),
                Vector((0.068, hy + 0.215, hz + 0.218)), Vector((0.0, hy + 0.245, hz + 0.248)),
                Vector((-0.068, hy + 0.215, hz + 0.218)),
            ],
            [
                Vector((-0.045, hy + 0.275, hz + 0.105)), Vector((0.045, hy + 0.275, hz + 0.105)),
                Vector((0.032, hy + 0.345, hz + 0.215)), Vector((0.0, hy + 0.365, hz + 0.238)),
                Vector((-0.032, hy + 0.345, hz + 0.215)),
            ],
            [
                Vector((-0.016, hy + 0.375, hz + 0.125)), Vector((0.016, hy + 0.375, hz + 0.125)),
                Vector((0.010, hy + 0.405, hz + 0.202)), Vector((0.0, hy + 0.415, hz + 0.215)),
                Vector((-0.010, hy + 0.405, hz + 0.202)),
            ],
        ]
        body.loft(crest_rings, lambda k, i: "pink_hi" if (k >= 2 or i in (2, 3)) else "pink", cap_start="pink", cap_end="pink_hi")
        # Crisp geometric origami cheek-wing tabs deeply rooted inside head sides
        for side in (1, -1):
            cheek_tab = [
                Vector((0.155 * side, hy - 0.035, hz + 0.068)),
                Vector((0.268 * side, hy + 0.005, hz + 0.048)),
                Vector((0.268 * side, hy + 0.115, hz - 0.010)),
                Vector((0.185 * side, hy + 0.085, hz - 0.068)),
            ]
            body.bevel_plate(cheek_tab, Vector((-0.088 * side, 0.0, 0.0)), "pink", "pink_dk", "pink_hi", bevel=0.22)

        # Razor-sharp architectural 12-point chamfered cyan duck-bill beak strictly below Joe's chin (base deeply inside head!)
        beak_prof = [
            (-0.102, 0.036), (-0.046, 0.060), (0.0, 0.064), (0.046, 0.060), (0.102, 0.036),
            (0.142, 0.004), (0.138, -0.012), (0.080, -0.048),
            (0.0, -0.056), (-0.080, -0.048), (-0.138, -0.012), (-0.142, 0.004),
        ]
        beak_rings = []
        for by_o, bz_o, sx_b, sz_b in (
            (hy - 0.015, hz - 0.082, 0.90, 0.80),
            (hy - 0.110, hz - 0.126, 1.00, 0.94),
            (hy - 0.185, hz - 0.136, 0.98, 0.92),
            (hy - 0.285, hz - 0.148, 0.82, 0.80),
            (hy - 0.395, hz - 0.160, 0.58, 0.60),
            (hy - 0.490, hz - 0.170, 0.32, 0.36),
            (hy - 0.545, hz - 0.176, 0.14, 0.18),
        ):
            beak_rings.append([Vector((x * sx_b, by_o, bz_o + zl * sz_b)) for (x, zl) in beak_prof])
        body.loft(
            beak_rings,
            lambda k, i: "pink_dk" if k == 0 else ("cyan_hi" if (i in (0, 1, 2, 3, 4) or k >= 5) else ("cyan_dk" if i in (7, 8, 9) else "cyan")),
            cap_start="pink_dk",
            cap_end="cyan_hi",
        )

    # 2. Razor-sharp flat-planed V-prow coral-pink origami torso with clean cyan underbelly prism
    body.tag = "body"
    hip_z, top_z = 0.15, 0.55
    with L.mat_slot(body, "matte"):
        t_prof = [
            (-0.155, -0.180), (-0.040, -0.310), (0.0, -0.322), (0.040, -0.310), (0.155, -0.180),
            (0.228, -0.075), (0.256, -0.020), (0.256, 0.085), (0.225, 0.165),
            (0.165, 0.250), (0.045, 0.302), (-0.045, 0.302), (-0.165, 0.250),
            (-0.225, 0.165), (-0.256, 0.085), (-0.256, -0.020), (-0.228, -0.075),
        ]
        # Crisp angular bi-pyramidal torso planes (sharp hip crease -> wide V-belt crease -> sharp angled chest slope -> flat shoulder deck)
        torso_rings = [
            _pory_ring(t_prof, hip_z, 0.015, 0.72, 0.74),
            _pory_ring(t_prof, hip_z + 0.125, 0.000, 1.10, 1.10),
            _pory_ring(t_prof, hip_z + 0.185, -0.004, 1.13, 1.13),
            _pory_ring(t_prof, hip_z + 0.325, -0.022, 0.92, 0.94),
            _pory_ring(t_prof, top_z, -0.035, 0.58, 0.62),
        ]

        def pory_torso_pal(k: int, i: int) -> str:
            if k <= 0 and i in (0, 1, 2, 3, 4, 16):
                return "cyan_dk"
            if k == 1 and i in (0, 1, 2, 3, 4, 16):
                return "cyan_hi" if i in (1, 2) else "cyan"
            if k == 0:
                return "cyan_dk" if i in (5, 15) else "pink_dk"
            if k >= 3:
                return "pink_hi"
            if i in (1, 2):
                return "pink_hi"
            return "pink_dk" if i in (9, 10, 11) else "pink"

        body.loft(torso_rings, pory_torso_pal, cap_start="cyan_dk", cap_end="pink")

        # Clean proud symmetric origami shoulder-armor plates & upper dorsal spine fin (clear of tail!)
        for side in (1, -1):
            sh_plate = [
                Vector((0.052 * side, -0.145, 0.525)),
                Vector((0.205 * side, -0.065, 0.488)),
                Vector((0.245 * side, 0.115, 0.448)),
                Vector((0.115 * side, 0.185, 0.495)),
                Vector((0.038 * side, 0.035, 0.542)),
            ]
            body.bevel_plate(sh_plate, Vector((0.0, 0.0, -0.045)), "pink_hi", "pink", "pink_dk", bevel=0.24)
        dorsal_keel = [
            Vector((-0.048, 0.215, 0.505)),
            Vector((0.048, 0.215, 0.505)),
            Vector((0.064, 0.305, 0.415)),
            Vector((0.042, 0.275, 0.335)),
            Vector((-0.042, 0.275, 0.335)),
            Vector((-0.064, 0.305, 0.415)),
        ]
        body.bevel_plate(dorsal_keel, Vector((0.0, -0.065, 0.0)), "pink_hi", "pink_dk", "pink", bevel=0.24)

        # Chamfered octagonal pink neck prism bridging torso & head cleanly
        neck_prof = [
            (-0.088, -0.115), (-0.025, -0.145), (0.025, -0.145), (0.088, -0.115),
            (0.122, -0.020), (0.122, 0.035), (0.085, 0.115), (-0.085, 0.115),
            (-0.122, 0.035), (-0.122, -0.020),
        ]
        body.loft(
            [
                _pory_ring(neck_prof, top_z - 0.032, -0.035, 1.04, 1.04),
                _pory_ring(neck_prof, (top_z + head_c[2]) * 0.5, -0.042, 0.90, 0.92),
                _pory_ring(neck_prof, head_c[2] - 0.088, -0.044, 0.96, 0.96),
            ],
            lambda k, i: "pink_hi" if i in (1, 2) and k == 1 else "pink",
            cap_start="pink_dk",
            cap_end="pink",
        )

        # 3. Bold razor-sharp angled cyan polygonal wing-plates anchored via pink shoulder mounts
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            mount_pts = [
                Vector((0.185 * side, -0.055, 0.435)),
                Vector((0.275 * side, -0.015, 0.445)),
                Vector((0.285 * side, 0.095, 0.345)),
                Vector((0.195 * side, 0.055, 0.315)),
            ]
            body.bevel_plate(mount_pts, Vector((-0.050 * side, 0.0, 0.0)), "pink", "pink_dk", "pink_hi", bevel=0.22)
            wing_outer = [
                Vector((0.245 * side, -0.075, 0.445)),
                Vector((0.355 * side, 0.005, 0.485)),
                Vector((0.425 * side, 0.085, 0.498)),
                Vector((0.468 * side, 0.255, 0.455)),
                Vector((0.420 * side, 0.365, 0.395)),
                Vector((0.355 * side, 0.395, 0.345)),
                Vector((0.285 * side, 0.235, 0.275)),
                Vector((0.235 * side, 0.025, 0.295)),
            ]
            body.bevel_plate(wing_outer, Vector((-0.072 * side, -0.015, -0.018)), "cyan_hi", "cyan_dk", "cyan", bevel=0.26)

        # 4. Tilted angular cyan polygonal wedge-feet planted cleanly at Z=0
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            ix, ox = 0.155 * side, 0.395 * side
            mx = 0.290 * side
            foot_rings = [
                [
                    Vector((ix, -0.35, 0.0)), Vector((mx * 0.96, -0.35, 0.0)),
                    Vector((ox * 0.92, -0.31, 0.0)), Vector((ox, -0.20, 0.0)),
                    Vector((ox * 0.98, 0.14, 0.0)), Vector((mx * 1.08, 0.21, 0.0)),
                    Vector((mx * 0.88, 0.22, 0.0)), Vector((ix, 0.20, 0.0)),
                ],
                [
                    Vector((ix, -0.33, 0.068)), Vector((mx * 0.95, -0.33, 0.064)),
                    Vector((ox * 0.91, -0.28, 0.058)), Vector((ox * 0.97, -0.18, 0.058)),
                    Vector((ox * 0.96, 0.13, 0.062)), Vector((mx * 1.06, 0.19, 0.070)),
                    Vector((mx * 0.88, 0.20, 0.075)), Vector((ix, 0.19, 0.080)),
                ],
                [
                    Vector((ix, -0.29, 0.102)), Vector((mx * 0.93, -0.28, 0.095)),
                    Vector((ox * 0.88, -0.25, 0.082)), Vector((ox * 0.93, -0.16, 0.082)),
                    Vector((ox * 0.93, 0.12, 0.086)), Vector((mx * 1.02, 0.17, 0.094)),
                    Vector((mx * 0.86, 0.18, 0.098)), Vector((ix, 0.17, 0.106)),
                ],
                [
                    Vector((ix, -0.22, 0.155)), Vector((mx * 0.94, -0.21, 0.145)),
                    Vector((ox * 0.92, -0.18, 0.132)), Vector((ox * 0.95, -0.08, 0.132)),
                    Vector((ox * 0.95, 0.11, 0.136)), Vector((mx * 1.00, 0.15, 0.145)),
                    Vector((mx * 0.87, 0.16, 0.150)), Vector((ix, 0.16, 0.162)),
                ],
                [
                    Vector((ix, -0.16, 0.205)), Vector((mx * 0.92, -0.15, 0.194)),
                    Vector((mx * 1.02, -0.12, 0.180)), Vector((mx * 1.06, -0.03, 0.180)),
                    Vector((mx * 1.06, 0.10, 0.184)), Vector((mx * 0.98, 0.14, 0.190)),
                    Vector((mx * 0.88, 0.15, 0.196)), Vector((ix, 0.15, 0.212)),
                ],
                [
                    Vector((ix * 0.85, -0.08, 0.278)), Vector((mx * 0.82, -0.07, 0.266)),
                    Vector((mx * 0.84, -0.05, 0.252)), Vector((mx * 0.86, 0.03, 0.252)),
                    Vector((mx * 0.86, 0.10, 0.252)), Vector((mx * 0.84, 0.11, 0.258)),
                    Vector((mx * 0.80, 0.12, 0.264)), Vector((ix * 0.85, 0.10, 0.280)),
                ],
            ]
            if side == -1:
                for ring in foot_rings:
                    ring.reverse()
            body.loft(foot_rings, lambda k, i: "cyan_hi" if k in (2, 3, 4) else ("cyan_dk" if k == 0 else "cyan"), cap_start="cyan_dk", cap_end="cyan_hi")

        # 5. Tall sharp architectural cyan origami prism tail deeply anchored inside torso back
        body.tag = "tail"
        tail_r = []
        for ty, tz, rx_t, ry_t in (
            (0.06, 0.20, 0.104, 0.080),
            (0.16, 0.23, 0.098, 0.076),
            (0.25, 0.33, 0.090, 0.070),
            (0.34, 0.46, 0.080, 0.062),
            (0.41, 0.59, 0.066, 0.052),
            (0.47, 0.74, 0.045, 0.036),
            (0.52, 0.88, 0.016, 0.016),
        ):
            tail_r.append(
                [
                    Vector((-rx_t, ty - ry_t * 0.72, tz + ry_t * 0.45)),
                    Vector((-rx_t * 0.35, ty - ry_t, tz + ry_t * 0.72)),
                    Vector((rx_t * 0.35, ty - ry_t, tz + ry_t * 0.72)),
                    Vector((rx_t, ty - ry_t * 0.72, tz + ry_t * 0.45)),
                    Vector((rx_t * 0.84, ty + ry_t * 0.70, tz - ry_t * 0.42)),
                    Vector((rx_t * 0.28, ty + ry_t, tz - ry_t * 0.65)),
                    Vector((-rx_t * 0.28, ty + ry_t, tz - ry_t * 0.65)),
                    Vector((-rx_t * 0.84, ty + ry_t * 0.70, tz - ry_t * 0.42)),
                ]
            )
        body.loft(tail_r, lambda k, i: "cyan_hi" if (k >= 4 or i in (0, 1, 2, 3)) else "cyan_dk", cap_start="cyan_dk", cap_end="cyan_hi")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.04, top_z), (0.0, head_c[1], head_c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.16, 0.23), (0.0, 0.51, 0.84)),
        ("Arm.L", "Body", (0.22, 0.0, 0.36), (0.40, 0.19, 0.38)),
        ("Arm.R", "Body", (-0.22, 0.0, 0.36), (-0.40, 0.19, 0.38)),
        ("Leg.L", "Root", (0.24, 0.0, 0.20), (0.27, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.24, 0.0, 0.20), (-0.27, -0.05, 0.02)),
    ]
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=(0.0, -0.20, 0.72),
    )


# --------------------------------------------------------------------------------------
# 2. PINSIRJOE (#127) — Massive serrated ivory pincer horns + segmented beetle carapace
# --------------------------------------------------------------------------------------
def build_pinsirjoe_ob(spec: dict):
    """Formidable beetle-armored Gen-1 Pinsir: broad faceted mahogany stag-beetle carapace
    with crisp thoracic collar & elytra seams, massive thick curved ivory-white stag-beetle
    pincer horns bristling with chunky beveled inner teeth deeply seated in crown, menacing
    vertical-toothed white grimace mouth cleanly below Joe's chin, muscular 3-clawed arms,
    and sturdy armored beetle legs.
    """
    fc = (0.0, -0.05, 0.635)
    fr = (0.335, 0.275, 0.305)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pin_shell": "#9b6c52",
            "pin_hi": "#b8876a",
            "pin_dk": "#5e3f30",
            "pin_belly": "#845842",
            "pin_ivory": "#f4efe2",
            "pin_ivory_sh": "#d6cbb4",
            "pin_mouth": "#22130f",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.66, 0.60),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )

    def _pincer_tooth(b: Vector, tip: Vector, r_w: float, r_h: float, side: int):
        """Chunky beveled stag-beetle mandible tooth solidly embedded in inner horn wall."""
        axis = tip - b
        length = axis.length
        if length < 1e-5:
            return
        d = axis / length
        u = Vector((0.0, 1.0, 0.0))
        v = d.cross(u).normalized()
        pts = [
            b + d * (0.0),
            b + d * (length * 0.45),
            b + d * (length * 0.82),
            tip,
        ]
        rings = []
        for idx, (p, sw, sh) in enumerate(zip(pts[:-1], (1.0, 0.86, 0.46), (1.0, 0.78, 0.38))):
            hw = r_w * sw
            hh = r_h * sh
            rings.append([
                p + u * hw,
                p + u * (hw * 0.45) + v * hh,
                p - u * (hw * 0.45) + v * hh,
                p - u * hw,
                p - u * (hw * 0.45) - v * hh,
                p + u * (hw * 0.45) - v * hh,
            ])
        vr = body.loft(rings, lambda k, _i: "pin_ivory_sh" if k == 0 else "pin_ivory", cap_start="pin_ivory_sh")
        body.fan(vr[-1], pts[-1], "pin_ivory")

    body.tag = "body"
    hip_z = 0.20
    crown_z = fc[2] + fr[2]
    segs_t = 20

    # Broad faceted mahogany-brown stag-beetle carapace with thoracic taper & rounded dome crown
    pin_sec = core.Sec(
        [
            (hip_z - 0.05, 0.03, 0.295, 0.245, 0.265),
            (hip_z + 0.06, 0.01, 0.385, 0.295, 0.315),
            (hip_z + 0.16, -0.01, 0.415, 0.312, 0.328),
            (hip_z + 0.26, -0.02, 0.388, 0.295, 0.312),
            (fc[2] - 0.12, fc[1], fr[0] * 1.15, fr[1] * 0.99, fr[1] * 1.08),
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

        # Crisp dorsal wing-case elytra plates & central dark vertical seam on back (tucked cleanly in shell)
        body.cone((0.0, 0.24, crown_z - 0.24), (0.0, 0.26, hip_z + 0.02), (0.036, 0.024), "pin_dk", segs=6)
        for side in (1, -1):
            body.sphere((0.155 * side, 0.155, 0.48), 0.195, 0.165, 0.275, "pin_shell", segs=12, rings=6)
            # Crisp angled brow-ridge armor plates framing Joe's face cleanly (zero face clip!)
            L.catmull_tube(
                body,
                [
                    (0.03 * side, fc[1] - fr[1] * 0.84, fc[2] + 0.17),
                    (0.16 * side, fc[1] - fr[1] * 0.72, fc[2] + 0.20),
                    (0.28 * side, fc[1] - 0.03, fc[2] + 0.16),
                ],
                [(0.032, 0.024), (0.042, 0.028), (0.038, 0.026)],
                segs=6,
                samples=1,
                pal_fn="pin_dk",
                cap_start="pin_dk",
                cap_end="pin_shell",
            )
            # Sculpted thoracic collar seam below mouth sweeping up to shoulders
            L.catmull_tube(
                body,
                [
                    (0.0, -0.320, 0.295),
                    (0.24 * side, -0.245, 0.325),
                    (0.385 * side, -0.02, 0.385),
                    (0.25 * side, 0.24, 0.435),
                    (0.0, 0.30, 0.450),
                ],
                [(0.022, 0.018), (0.024, 0.020), (0.026, 0.022), (0.024, 0.018), (0.022, 0.016)],
                segs=6,
                samples=2,
                pal_fn="pin_dk",
                cap_start="pin_dk",
                cap_end="pin_dk",
            )

        # Flush horizontal abdominal carapace segments ONLY below the mouth (strictly L/R symmetric!)
        for z_seg, w_seg, d_seg, pal_seg in (
            (0.210, 0.220, 0.018, "pin_belly"),
            (0.255, 0.255, 0.018, "pin_shell"),
        ):
            y_f = pin_sec.front_y(0.0, z_seg)
            seg_rings = []
            for dz_off, sc in ((-0.018, 0.88), (0.0, 1.00), (0.018, 0.88)):
                seg_rings.append([
                    Vector((0.025, y_f - d_seg * sc, z_seg + dz_off)),
                    Vector((w_seg * 0.55 * sc, y_f - d_seg * 0.50 * sc, z_seg + dz_off)),
                    Vector((w_seg * sc, y_f + 0.055, z_seg + dz_off)),
                    Vector((0.025, y_f + 0.095, z_seg + dz_off)),
                    Vector((-0.025, y_f + 0.095, z_seg + dz_off)),
                    Vector((-w_seg * sc, y_f + 0.055, z_seg + dz_off)),
                    Vector((-w_seg * 0.55 * sc, y_f - d_seg * 0.50 * sc, z_seg + dz_off)),
                    Vector((-0.025, y_f - d_seg * sc, z_seg + dz_off)),
                ])
            body.loft(seg_rings, lambda k, _i: "pin_dk" if k == 0 else pal_seg, closed=True, cap_start="pin_dk", cap_end=pal_seg)

        # Menacing Gen-1 vertical-toothed white grimace mouth cleanly recessed below Joe's chin (zero face clip!)
        mz = 0.376
        my = -0.326
        body.sphere((0.0, my + 0.020, mz), 0.155, 0.048, 0.088, "pin_mouth", segs=16, rings=6)
        # Sculpted dark lip bezel framing the grimace cavity
        lip_pts = []
        for i in range(13):
            ang = 2.0 * math.pi * (i % 12) / 12
            lip_pts.append((math.cos(ang) * 0.152, my + 0.010 + (abs(math.cos(ang)) ** 1.4) * 0.026, mz + math.sin(ang) * 0.078))
        L.catmull_tube(
            body,
            lip_pts,
            [(0.022, 0.020)] * len(lip_pts),
            segs=6,
            samples=1,
            pal_fn="pin_dk",
            up_hint=Vector((0, -1, 0)),
        )
        # Iconic Gen-1 interlocking vertical ivory tooth columns inside the dark oval grimace
        for tx_abs, h_frac in ((0.0, 1.0), (0.042, 0.94), (0.084, 0.80), (0.120, 0.56)):
            sides = (0,) if tx_abs == 0.0 else (1, -1)
            for sgn_x in sides:
                tx = tx_abs * sgn_x
                y_tooth = my - 0.022 + (tx_abs / 0.14) * 0.026
                h_col = 0.070 * h_frac
                body.cone(
                    (tx, y_tooth, mz + h_col),
                    (tx, y_tooth - 0.004, mz - h_col),
                    (0.016, 0.012),
                    "pin_ivory",
                    segs=6,
                    r_tip=0.012,
                )

        # MASSIVE, THICK, CURVED IVORY-WHITE STAG-BEETLE PINCER HORNS with chunky beveled inner teeth!
        for side in (1, -1):
            # Thick armored beetle horn-socket collar deeply seated inside crown
            body.sphere((0.185 * side, -0.01, crown_z - 0.07), 0.165, 0.142, 0.126, "pin_dk", segs=12, rings=6)
            pts_p = [
                (0.18 * side, -0.01, crown_z - 0.10),
                (0.36 * side, -0.02, crown_z + 0.06),
                (0.47 * side, -0.05, crown_z + 0.25),
                (0.44 * side, -0.09, crown_z + 0.44),
                (0.28 * side, -0.14, crown_z + 0.58),
                (0.11 * side, -0.17, crown_z + 0.65),
            ]
            rads_p = [
                (0.152, 0.118),
                (0.142, 0.108),
                (0.128, 0.096),
                (0.104, 0.078),
                (0.070, 0.054),
                (0.018, 0.016),
            ]
            L.catmull_tube(
                body,
                pts_p,
                rads_p,
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "pin_ivory_sh" if k <= 1 else "pin_ivory",
                cap_start="pin_ivory_sh",
                cap_end="pin_ivory",
            )
            # 5 bold chunky beveled stag-beetle teeth projecting inward from the inner horn edge
            for b_pt, t_pt, rw, rh in (
                ((0.29 * side, -0.03, crown_z + 0.08), (0.14 * side, -0.05, crown_z + 0.12), 0.054, 0.044),
                ((0.37 * side, -0.05, crown_z + 0.20), (0.18 * side, -0.07, crown_z + 0.24), 0.058, 0.048),
                ((0.39 * side, -0.07, crown_z + 0.32), (0.19 * side, -0.09, crown_z + 0.35), 0.056, 0.046),
                ((0.34 * side, -0.10, crown_z + 0.45), (0.16 * side, -0.12, crown_z + 0.47), 0.050, 0.040),
                ((0.24 * side, -0.13, crown_z + 0.56), (0.10 * side, -0.15, crown_z + 0.57), 0.040, 0.032),
            ):
                _pincer_tooth(Vector(b_pt), Vector(t_pt), rw, rh, side)

    # Strong muscular armored beetle arms raised wide in Pinsir's iconic grappling pose!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.37 * side, -0.02, 0.56), 0.126, 0.114, 0.108, "pin_dk", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.42 * side, -0.02, 0.56))
        el = Vector((0.63 * side, -0.09, 0.65))
        wr = Vector((0.60 * side, -0.22, 0.90))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.108, 0.098, 0.096, "pin_shell", segs=10, rings=5)
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.098, 0.092), (0.084, 0.078), (0.072, 0.068)],
                segs=10,
                samples=2,
                pal_fn="pin_shell",
                cap_start="pin_shell",
                cap_end="pin_dk",
            )
            # Armored beetle elbow guard & fierce 3-clawed grappling hand
            body.sphere(el, 0.092, 0.086, 0.086, "pin_dk", segs=8, rings=5)
            body.cone(el, el + Vector((0.12 * side, 0.04, -0.04)), (0.040, 0.008), "pin_dk", segs=5)
            body.sculpted_claw_hand(
                wr,
                Vector((-0.26 * side, -0.45, 0.85)).normalized(),
                Vector((0, -1, 0)),
                Vector((side, 0, 0)),
                0.080,
                "pin_shell",
                "pin_ivory",
                fingers=3,
            )

    # Sturdy armored beetle thighs, knee guards & 3-clawed feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.235 * side, 0.0, hip_z + 0.01), 0.132, 0.122, 0.116, "pin_dk", segs=10, rings=5)
        L.biped_leg(body, side, tag, 0.24, hip_z + 0.01, 0.122, 0.086, "pin_shell", "pin_dk", pal_claw="pin_ivory", claw_count=3, foot_size=(0.170, 0.215, 0.072))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.44)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.38, -0.02, 0.56), (0.58, -0.20, 0.86)),
        ("Arm.R", "Body", (-0.38, -0.02, 0.56), (-0.58, -0.20, 0.86)),
        ("Leg.L", "Root", (0.235, 0.0, hip_z + 0.01), (0.24, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.235, 0.0, hip_z + 0.01), (-0.24, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.06, fc[2] + 0.12))


# --------------------------------------------------------------------------------------
# 3. TAUROSJOE (#128) — Furry mane + curved horns + 3 braided whip tails
# --------------------------------------------------------------------------------------
def build_taurosjoe_ob(spec: dict):
    """Powerful muscular Gen-1 charging bull: broad barrel-chested golden-tan torso,
    voluminous multi-layered dark-chocolate shaggy neck/shoulder mane, 3 crisp circular
    metallic forehead studs, bold sweeping bull horns, muscular bent hooved legs, and
    3 dynamic S-curved whip-tails topped with lush bushy dark-brown fur tufts!
    """
    head_c = (0.0, -0.35, 0.62)
    head_r = (0.186, 0.175, 0.160)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tau_hide": "#ca924e",
            "tau_hide_hi": "#dfa964",
            "tau_hide_dk": "#9b6930",
            "tau_mane": "#5a3a20",
            "tau_mane_hi": "#734c2b",
            "tau_mane_dk": "#3c2514",
            "tau_horn": "#d9e1ea",
            "tau_horn_dk": "#7c8590",
            "tau_horn_collar": "#47372d",
            "tau_stud": "#d4dee9",
            "tau_stud_rim": "#6d7886",
            "tau_muzzle": "#482f1c",
            "tau_hoof": "#2a1e16",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="tau_hide",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _forehead_stud(center_pt: tuple[float, float, float], normal_dir: Vector, r_outer: float) -> None:
        n = normal_dir.normalized()
        u, v = core.ortho_frame(n, Vector((1.0, 0.0, 0.0)))
        c_p = Vector(center_pt)
        # Low-profile beveled circular metallic medallion seated deeply inside skull
        rings = [
            core.axis_ring(c_p - n * 0.020, u, v, r_outer * 1.04, r_outer * 1.04, 14),
            core.axis_ring(c_p + n * 0.001, u, v, r_outer * 1.02, r_outer * 1.02, 14),
            core.axis_ring(c_p + n * 0.005, u, v, r_outer * 0.80, r_outer * 0.80, 14),
        ]
        vr = body.loft(
            rings,
            lambda k, _i: "tau_stud_rim" if k == 0 else "tau_stud",
            closed=True,
            cap_start="tau_stud_rim",
        )
        body.fan(vr[-1], c_p + n * 0.006, "tau_stud")

    def _cloven_hoof(cx: float, cy: float, r_ankle: float) -> None:
        with L.mat_slot(body, "gloss"):
            # Twin angled cloven hoof wedges grounded cleanly at z=0.0
            for toe_s in (1, -1):
                tx = cx + toe_s * r_ankle * 0.50
                r0 = core.ellipse_ring(tx, cy - 0.018, 0.000, r_ankle * 0.52, r_ankle * 0.92, 8)
                r1 = core.ellipse_ring(tx * 0.98 + cx * 0.02, cy - 0.012, 0.024, r_ankle * 0.48, r_ankle * 0.84, 8)
                r2 = core.ellipse_ring(cx + toe_s * r_ankle * 0.36, cy - 0.006, 0.052, r_ankle * 0.44, r_ankle * 0.72, 8)
                body.loft([r0, r1, r2], "tau_hoof", closed=True, cap_start="tau_hoof", cap_end="tau_hoof")
            # Rear pastern / dewclaw bridge tying the two hoof halves solidly into the ankle
            body.sphere((cx, cy + 0.012, 0.044), r_ankle * 0.92, r_ankle * 0.95, 0.036, "tau_hoof", segs=8, rings=4)

    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    with L.mat_slot(body, "matte"):
        # Broad sculpted bovine dark-brown muzzle cleanly tucked below Joe's chin (zero face clipping)
        mz_y = hy - head_r[1] * 0.56
        mz_z = hz - head_r[2] * 0.72
        body.sphere((0.0, mz_y, mz_z), 0.120, 0.080, 0.036, "tau_muzzle", segs=14, rings=6)
        for side in (1, -1):
            body.sphere((0.064 * side, mz_y - 0.020, mz_z + 0.005), 0.052, 0.044, 0.030, "tau_muzzle", segs=10, rings=5)
        # Sculpted pointed bull ears nestled cleanly beneath horn bases
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.145 * side, hy + 0.03, hz + 0.01),
                (0.225 * side, hy + 0.06, hz - 0.01),
                (0.295 * side, hy + 0.10, hz - 0.04),
                0.068,
                0.058,
                0.030,
                "tau_hide",
                "tau_mane_dk",
                up_hint=Vector((0.0, -0.35, 0.94)),
            )

    with L.mat_slot(body, "gloss"):
        # Bold thick sweeping curved silver-grey bull horns deeply seated inside skull
        for side in (1, -1):
            # Sculpted dark horn-root collar seated deeply inside cranial wall
            body.sphere((0.120 * side, hy + 0.02, hz + 0.065), 0.076, 0.074, 0.072, "tau_horn_collar", segs=10, rings=5)
            horn_pts = [
                (0.105 * side, hy + 0.02, hz + 0.065),
                (0.225 * side, hy - 0.01, hz + 0.088),
                (0.360 * side, hy - 0.09, hz + 0.160),
                (0.420 * side, hy - 0.21, hz + 0.290),
                (0.340 * side, hy - 0.27, hz + 0.435),
                (0.235 * side, hy - 0.25, hz + 0.535),
            ]
            L.catmull_tube(
                body,
                horn_pts,
                [(0.074, 0.070), (0.066, 0.062), (0.054, 0.050), (0.040, 0.038), (0.023, 0.022), (0.005, 0.005)],
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: "tau_horn_dk" if k >= 12 else "tau_horn",
                cap_start="tau_horn_collar",
                cap_end="tau_horn_dk",
            )

    with L.mat_slot(body, "metal"):
        # 3 iconic beveled circular metallic silver forehead studs along brow centerline
        for sz_off, sy_off, sr, nz, ny in (
            (0.150, -0.088, 0.025, 0.74, -0.67),
            (0.116, -0.118, 0.023, 0.58, -0.81),
            (0.082, -0.140, 0.021, 0.36, -0.93),
        ):
            _forehead_stud((0.0, hy + sy_off, hz + sz_off), Vector((0.0, ny, nz)), sr)

    # Massive muscular charging bull torso: huge broad shoulder hump tapering into sleek hindquarters
    body.tag = "body"
    z_hip = 0.43
    with L.mat_slot(body, "matte"):
        torso_pts = [
            (0.0, 0.44, z_hip - 0.02),
            (0.0, 0.34, z_hip + 0.00),
            (0.0, 0.20, z_hip + 0.02),
            (0.0, 0.04, z_hip + 0.06),
            (0.0, -0.14, z_hip + 0.13),
            (0.0, -0.26, z_hip + 0.17),
            (0.0, -0.32, z_hip + 0.18),
        ]
        torso_rads = [
            (0.175, 0.165),
            (0.215, 0.205),
            (0.195, 0.195),
            (0.255, 0.245),
            (0.345, 0.305),
            (0.295, 0.265),
            (0.220, 0.205),
        ]
        L.catmull_tube(
            body,
            torso_pts,
            torso_rads,
            segs=18,
            samples=3,
            pal_fn=lambda k, _i: "tau_mane" if k >= 10 else ("tau_hide_hi" if k in (5, 6, 7, 8, 9) else ("tau_hide_dk" if k <= 1 else "tau_hide")),
            cap_start="tau_hide_dk",
            cap_end="tau_mane",
        )
        # Muscular haunch flanks behind the waist
        for side in (1, -1):
            body.sphere((0.105 * side, 0.34, z_hip + 0.01), 0.125, 0.145, 0.120, "tau_hide", segs=12, rings=6)

        # Voluminous, lush, dark-chocolate shaggy multi-layered bull mane cape & shoulder ruff
        body.sphere((0.0, -0.16, 0.56), 0.385, 0.275, 0.295, "tau_mane", segs=16, rings=9)
        body.sphere((0.0, -0.12, 0.67), 0.320, 0.235, 0.235, "tau_mane_hi", segs=14, rings=7)
        body.sphere((0.0, -0.24, 0.43), 0.275, 0.190, 0.175, "tau_mane_dk", segs=14, rings=6)

        # Tier 1 & Tier 2: Swept-back draped shaggy fur cape locks (hugging shoulders, NOT radial hedgehog spikes!)
        for tier_y, tier_rx, tier_rz, plume_len, plume_w, plume_t, n_pairs in (
            (-0.18, 0.33, 0.25, 0.20, 0.155, 0.092, 6),
            (-0.07, 0.30, 0.23, 0.22, 0.165, 0.098, 5),
        ):
            for idx_p in range(n_pairs + 1):
                ang = math.pi * idx_p / n_pairs  # 0 (top) to pi (bottom)
                ca, sa = math.cos(ang), math.sin(ang)
                p_main = "tau_mane_hi" if idx_p % 2 == 0 else "tau_mane"
                p_tip = "tau_mane" if idx_p % 2 == 0 else "tau_mane_dk"
                sides = (0,) if (idx_p == 0 or idx_p == n_pairs) else (1, -1)
                len_scale = 0.52 if idx_p == n_pairs else 1.0
                for s_x in sides:
                    bx = s_x * tier_rx * sa
                    bz = 0.57 + tier_rz * ca
                    # Sweep backward (+Y) and gently outward/downward along the shoulder cape
                    out_dir = Vector((s_x * sa * 0.34, 0.88, ca * 0.28 - 0.24)).normalized()
                    b_pt = Vector((bx * 0.90, tier_y, bz))
                    m_pt = b_pt + out_dir * (plume_len * len_scale * 0.54)
                    t_pt = b_pt + out_dir * (plume_len * len_scale) + Vector((0.0, 0.04, -0.02))
                    body.fur_plume(b_pt, m_pt, t_pt, plume_w * len_scale, plume_t * len_scale, p_main, p_tip, segs=6)

        # Rugged dorsal shaggy mane ridge crest sweeping backward behind Joe's head
        for mz_off, my_off, m_len in ((0.13, 0.03, 0.19), (0.18, 0.12, 0.22), (0.16, 0.22, 0.20), (0.09, 0.31, 0.16)):
            b_pt = Vector((0.0, hy + my_off, hz + mz_off))
            m_pt = b_pt + Vector((0.0, 0.09, 0.07))
            t_pt = b_pt + Vector((0.0, m_len * 0.85, m_len * 0.45))
            body.fur_plume(b_pt, m_pt, t_pt, 0.155, 0.095, "tau_mane_hi", "tau_mane_dk", segs=6)

    # Sturdy muscular bent bull legs with sculpted dark cloven hooves grounded at z=0
    with L.mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            lx, ly = 0.215 * side, -0.17
            body.tag = "body"
            body.sphere((lx * 0.90, ly, z_hip + 0.03), 0.115, 0.120, 0.115, "tau_mane", segs=10, rings=6)
            body.tag = tag
            L.catmull_tube(
                body,
                [
                    (lx * 0.90, ly, z_hip + 0.03),
                    (lx * 1.02, ly + 0.035, z_hip * 0.56),
                    (lx * 0.98, ly - 0.008, 0.15),
                    (lx * 0.98, ly - 0.012, 0.045),
                ],
                [(0.088, 0.096), (0.068, 0.074), (0.050, 0.052), (0.046, 0.050)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "tau_mane_dk" if k <= 1 else ("tau_hide_dk" if k >= 5 else "tau_hide"),
                cap_start="tau_mane",
                cap_end="tau_hoof",
            )
            _cloven_hoof(lx * 0.98, ly - 0.012, 0.050)

        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            lx, ly = 0.195 * side, 0.35
            body.tag = "body"
            body.sphere((lx * 0.88, ly, z_hip + 0.02), 0.125, 0.135, 0.120, "tau_hide", segs=10, rings=6)
            body.tag = tag
            L.catmull_tube(
                body,
                [
                    (lx * 0.88, ly, z_hip + 0.02),
                    (lx * 1.02, ly - 0.045, z_hip * 0.62),
                    (lx * 1.00, ly + 0.042, z_hip * 0.32),
                    (lx * 0.98, ly - 0.012, 0.045),
                ],
                [(0.102, 0.114), (0.074, 0.084), (0.054, 0.058), (0.046, 0.050)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "tau_hide_dk" if k >= 5 else "tau_hide",
                cap_start="tau_hide",
                cap_end="tau_hoof",
            )
            _cloven_hoof(lx * 0.98, ly - 0.012, 0.050)

    # 3 expressive sweeping S-curved whip-tails topped with lush bushy dark-brown tufts
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.43, z_hip + 0.02), 0.082, 0.076, 0.076, "tau_hide_dk", segs=10, rings=5)
        tail_paths = [
            [(0.0, 0.41, z_hip + 0.02), (0.0, 0.60, z_hip + 0.18), (0.0, 0.72, z_hip + 0.44), (0.0, 0.88, z_hip + 0.54)],
            [(0.03, 0.41, z_hip + 0.02), (0.18, 0.58, z_hip + 0.14), (0.36, 0.72, z_hip + 0.34), (0.44, 0.64, z_hip + 0.48)],
            [(-0.03, 0.41, z_hip + 0.02), (-0.18, 0.58, z_hip + 0.14), (-0.36, 0.72, z_hip + 0.34), (-0.44, 0.64, z_hip + 0.48)],
        ]
        for t_pts in tail_paths:
            pts_s, tans_s = L.catmull_tube(
                body,
                t_pts,
                [(0.044, 0.044), (0.030, 0.030), (0.024, 0.024), (0.019, 0.019)],
                segs=8,
                samples=4,
                pal_fn=lambda k, _i: "tau_hide_dk" if k >= 9 else "tau_hide",
                cap_start="tau_hide",
                cap_end="tau_mane",
            )
            tip = pts_s[-1]
            t_dir = tans_s[-1].normalized()
            tu, tv = core.ortho_frame(t_dir, Vector((0.0, 0.0, 1.0)))
            body.sphere(tip, 0.056, 0.056, 0.056, "tau_mane", segs=8, rings=5)
            # Lush multi-layered bushy fur spade at tail tip
            body.fur_plume(tip - t_dir * 0.01, tip + t_dir * 0.075, tip + t_dir * 0.165, 0.115, 0.105, "tau_mane_hi", "tau_mane_dk", segs=6)
            for ang in (0.0, 1.26, -1.26, 2.51, -2.51):
                rad_v = tu * math.cos(ang) + tv * math.sin(ang)
                b_f = tip + rad_v * 0.022
                m_f = tip + t_dir * 0.065 + rad_v * 0.058
                e_f = tip + t_dir * 0.140 + rad_v * 0.026
                body.fur_plume(b_f, m_f, e_f, 0.078, 0.062, "tau_mane", "tau_mane_dk", segs=5)

    bones = [
        ("Root", None, (0.0, 0.06, 0.28), (0.0, 0.06, z_hip)),
        ("Body", "Root", (0.0, 0.06, z_hip), (0.0, -0.22, 0.58)),
        ("Head", "Body", (0.0, -0.22, 0.58), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.41, z_hip + 0.02), (0.0, 0.80, z_hip + 0.48)),
        ("Arm.L", "Root", (0.215, -0.17, z_hip), (0.215, -0.17, 0.02)),
        ("Arm.R", "Root", (-0.215, -0.17, z_hip), (-0.215, -0.17, 0.02)),
        ("Leg.L", "Root", (0.195, 0.35, z_hip), (0.195, 0.35, 0.02)),
        ("Leg.R", "Root", (-0.195, 0.35, z_hip), (-0.195, 0.35, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. MAGIKARPJOE (#129) — Crisp flat-shaded carp + 3-point gold crown + whiskers
# --------------------------------------------------------------------------------------
def build_magikarpjoe_ob(spec: dict):
    """Iconic, hilarious high-detail Gen-1 Magikarp: plump dynamically arched vermilion-orange
    carp body with crisp faceted scale silhouette & clean pale cream belly underside, gleaming
    golden-yellow 3-pointed crown dorsal fin & matching golden lower ventral fin, wide crisp
    pearl-white & orange double-lobed tail fin, long sweeping golden-yellow catfish barbels,
    and cute open pink-lip mouth contour tucked cleanly below Joe's chin.
    """
    z_lift = 0.06
    head_c = (0.0, -0.22, 0.45 + z_lift)
    head_r = (0.174, 0.166, 0.160)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "karp_scale": "#ff7846",
            "karp_gold_dk": "#d49818",
            "karp_mouth": "#3e1414",
            "karp_white": "#faf7f0",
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

    # Plump dynamically arched vermilion-orange carp body with clean symmetric pale cream belly
    body.tag = "body"
    ctrl_carp = [
        (0.0, -0.17, 0.45 + z_lift),
        (0.0, -0.02, 0.48 + z_lift),
        (0.0, 0.14, 0.44 + z_lift),
        (0.0, 0.28, 0.37 + z_lift),
        (0.0, 0.39, 0.36 + z_lift),
        (0.0, 0.46, 0.37 + z_lift),
    ]
    rads_carp = [
        (0.172, 0.184),
        (0.212, 0.258),
        (0.186, 0.236),
        (0.118, 0.156),
        (0.062, 0.088),
        (0.042, 0.062),
    ]

    def _carp_body_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z < -0.36:
            return "hi"
        if nrm.z > 0.62:
            return "dark"
        return "main"

    with L.mat_slot(body, "matte"):
        pts_c, _ = L.catmull_tube(
            body,
            ctrl_carp,
            rads_carp,
            segs=20,
            samples=3,
            cap_start="main",
            cap_end="dark",
            pal_pos_fn=_carp_body_pal,
            up_hint=Vector((0, 0, 1)),
        )

        # Crisp sculpted gill-plate crescent & symmetric faceted diamond scales on both flanks
        for side in (1, -1):
            gill_pts = [
                Vector((0.155 * side, -0.11, 0.54 + z_lift)),
                Vector((0.194 * side, -0.05, 0.47 + z_lift)),
                Vector((0.192 * side, -0.03, 0.38 + z_lift)),
                Vector((0.152 * side, -0.09, 0.36 + z_lift)),
            ]
            body.bevel_plate(gill_pts, Vector((-0.032 * side, 0.0, 0.0)), "karp_scale", "dark", "main", bevel=0.20)
            scale_coords = [
                (0.196, 0.02, 0.50 + z_lift),
                (0.204, 0.08, 0.44 + z_lift),
                (0.192, 0.04, 0.39 + z_lift),
                (0.186, 0.14, 0.48 + z_lift),
                (0.178, 0.14, 0.38 + z_lift),
                (0.154, 0.21, 0.41 + z_lift),
            ]
            for sx, sy, sz in scale_coords:
                dx = sx * side
                d_pts = [
                    Vector((dx, sy, sz + 0.044)),
                    Vector((dx - 0.008 * side, sy + 0.046, sz)),
                    Vector((dx, sy, sz - 0.044)),
                    Vector((dx - 0.008 * side, sy - 0.042, sz)),
                ]
                body.bevel_plate(d_pts, Vector((-0.034 * side, 0.0, 0.0)), "karp_scale", "main", "dark", bevel=0.22)

    # Cute open pink-lip mouth contour tucked cleanly below Joe's chin + long sweeping golden barbels
    body.tag = "head"
    lip_c = Vector((0.0, head_c[1] - head_r[1] * 0.78, head_c[2] - head_r[2] * 0.88))
    with L.mat_slot(body, "gloss"):
        body.sphere(lip_c + Vector((0.0, 0.014, 0.0)), 0.056, 0.026, 0.032, "karp_mouth", segs=10, rings=5)
        lip_rings = []
        n_lip = 12
        for i in range(n_lip):
            th = 2.0 * math.pi * i / n_lip
            c_ring = lip_c + Vector((math.cos(th) * 0.062, -0.004, math.sin(th) * 0.034))
            rad_d = Vector((math.cos(th), 0.0, math.sin(th)))
            fwd = Vector((0.0, -1.0, 0.0))
            sub_r = []
            for j in range(6):
                ph = 2.0 * math.pi * j / 6.0
                sub_r.append(c_ring + rad_d * (math.cos(ph) * 0.020) + fwd * (math.sin(ph) * 0.018))
            lip_rings.append(sub_r)
        lip_rings.append(lip_rings[0])
        body.loft(lip_rings, "lip", closed=False)

        # Long sweeping golden-yellow catfish barbels curving outward & curling gracefully upward at tips
        for side in (1, -1):
            b_pts = [
                (0.105 * side, head_c[1] - 0.04, head_c[2] - 0.08),
                (0.245 * side, head_c[1] - 0.10, head_c[2] - 0.13),
                (0.415 * side, head_c[1] - 0.07, head_c[2] - 0.18),
                (0.540 * side, head_c[1] + 0.01, head_c[2] - 0.14),
                (0.595 * side, head_c[1] + 0.07, head_c[2] - 0.04),
            ]
            L.catmull_tube(
                body,
                b_pts,
                [(0.028, 0.028), (0.022, 0.022), (0.016, 0.016), (0.011, 0.011), (0.005, 0.005)],
                segs=7,
                samples=2,
                pal_fn="gold",
                cap_start="karp_gold_dk",
                cap_end="gold",
            )
            body.sphere(b_pts[-1], 0.007, 0.007, 0.007, "gold", segs=6, rings=4)

    # Gleaming golden-yellow 3-pointed crown dorsal fin & matching golden lower ventral fin
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        crown_pts = [
            Vector((0.0, -0.09, 0.62 + z_lift)),
            Vector((0.0, -0.09, 0.89 + z_lift)),
            Vector((0.0, -0.02, 0.80 + z_lift)),
            Vector((0.0, 0.04, 0.96 + z_lift)),
            Vector((0.0, 0.11, 0.79 + z_lift)),
            Vector((0.0, 0.18, 0.90 + z_lift)),
            Vector((0.0, 0.21, 0.59 + z_lift)),
        ]
        body.bevel_plate(
            [p + Vector((-0.018, 0.0, 0.0)) for p in crown_pts],
            Vector((0.036, 0.0, 0.0)),
            "gold",
            "gold",
            "karp_gold_dk",
            bevel=0.24,
        )
        for ry, rz in ((-0.08, 0.86), (0.04, 0.93), (0.17, 0.87)):
            body.limb([((0.0, 0.03, 0.62 + z_lift), 0.016, 0.016), ((0.0, ry, rz + z_lift), 0.007, 0.007)], "karp_gold_dk", segs=6, cap_end="gold")

        ventral_pts = [
            Vector((0.0, 0.04, 0.24 + z_lift)),
            Vector((0.0, 0.05, 0.08 + z_lift)),
            Vector((0.0, 0.11, 0.14 + z_lift)),
            Vector((0.0, 0.16, 0.07 + z_lift)),
            Vector((0.0, 0.21, 0.14 + z_lift)),
            Vector((0.0, 0.25, 0.10 + z_lift)),
            Vector((0.0, 0.26, 0.24 + z_lift)),
        ]
        body.bevel_plate(
            [p + Vector((-0.015, 0.0, 0.0)) for p in ventral_pts],
            Vector((0.030, 0.0, 0.0)),
            "gold",
            "gold",
            "karp_gold_dk",
            bevel=0.22,
        )

        # Wide rayed pearl-white pectoral fins
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            p_root = [
                (0.165 * side, -0.09, 0.42 + z_lift),
                (0.180 * side, -0.02, 0.39 + z_lift),
                (0.170 * side, 0.05, 0.36 + z_lift),
                (0.145 * side, 0.11, 0.33 + z_lift),
            ]
            p_tip = [
                (0.47 * side, -0.02, 0.41 + z_lift),
                (0.53 * side, 0.08, 0.33 + z_lift),
                (0.49 * side, 0.19, 0.24 + z_lift),
                (0.37 * side, 0.24, 0.19 + z_lift),
            ]
            L.b5b_ribbon_fin(
                body,
                p_root,
                p_tip,
                Vector((0.0, 0.0, 1.0)),
                0.020,
                lambda r, j, _c=0: "main" if r == 0 else ("dark" if j in (1, 3, 5) and r <= 1 else "karp_white"),
                "karp_white",
                rows=4,
                wave=0.018,
                scallop=0.14,
                rise=0.0,
            )
            for r_pt, t_pt in zip(p_root, p_tip):
                body.limb([(r_pt, 0.013, 0.013), (Vector(r_pt).lerp(Vector(t_pt), 0.90), 0.005, 0.005)], "main", segs=5)

        # Wide crisp pearl-white & orange double-lobed caudal tail fin (subtle symmetric V-flare)
        body.tag = "tail"
        for side in (1, -1):
            t_root = [
                (0.008 * side, 0.40, 0.42 + z_lift),
                (0.012 * side, 0.40, 0.395 + z_lift),
                (0.012 * side, 0.39, 0.370 + z_lift),
                (0.012 * side, 0.40, 0.345 + z_lift),
                (0.008 * side, 0.40, 0.32 + z_lift),
            ]
            t_tip = [
                (0.045 * side, 0.72, 0.70 + z_lift),
                (0.068 * side, 0.78, 0.56 + z_lift),
                (0.036 * side, 0.65, 0.37 + z_lift),
                (0.068 * side, 0.78, 0.19 + z_lift),
                (0.045 * side, 0.70, 0.07 + z_lift),
            ]
            L.b5b_ribbon_fin(
                body,
                t_root,
                t_tip,
                Vector((side, 0.0, 0.0)),
                0.020,
                lambda r, j, _c=0: "dark" if r == 0 else ("main" if (r == 1 or j in (0, 8)) else "karp_white"),
                "main",
                rows=5,
                wave=0.014,
                scallop=0.14,
                rise=0.0,
            )
            for idx_r in (0, 4):
                body.limb([(t_root[idx_r], 0.016, 0.016), (Vector(t_root[idx_r]).lerp(Vector(t_tip[idx_r]), 0.92), 0.006, 0.006)], "main", segs=5)

    def _carp_tail_w(pos: Vector):
        if pos.y < 0.26:
            return {"Body": 1.0}
        if pos.y > 0.42:
            return {"Tail": 1.0}
        t = (pos.y - 0.26) / 0.16
        return {"Body": 1.0 - t, "Tail": t}

    bones = [
        ("Root", None, (0.0, 0.0, 0.16 + z_lift), (0.0, 0.0, 0.42 + z_lift)),
        ("Body", "Root", (0.0, 0.0, 0.42 + z_lift), (0.0, -0.15, 0.45 + z_lift)),
        ("Head", "Body", (0.0, -0.15, 0.45 + z_lift), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.37 + z_lift), (0.0, 0.72, 0.37 + z_lift)),
        ("Arm.L", "Body", (0.16, -0.02, 0.38 + z_lift), (0.48, 0.10, 0.32 + z_lift)),
        ("Arm.R", "Body", (-0.16, -0.02, 0.38 + z_lift), (-0.48, 0.10, 0.32 + z_lift)),
        ("Leg.L", "Root", (0.10, 0.10, 0.24 + z_lift), (0.10, 0.10, 0.08 + z_lift)),
        ("Leg.R", "Root", (-0.10, 0.10, 0.24 + z_lift), (-0.10, 0.10, 0.08 + z_lift)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c, weight_overrides={"body": _carp_tail_w, "tail": _carp_tail_w})


# --------------------------------------------------------------------------------------
# 5. GYARADOSJOE (#130) — Sweeping sea-dragon coils + swept crown + roaring whiskers
# --------------------------------------------------------------------------------------
def build_gyaradosjoe_ob(spec: dict):
    """Monumental, ferocious, thickly coiled cobalt-blue Gen-1 Gyarados sea-serpent:
    thick muscular segmented cobalt dragon coils with flush golden-cream armored ventral plates,
    dramatic 3-pronged royal-blue crown crest & flared 3-ray scalloped cheek fins, fierce sculpted
    curved ivory whisker barbels & fanged dragon jaw cleanly below Joe's chin, spiky dorsal ivory
    ridge fins marching down the spine, and a sweeping fanned 4-lobe caudal dragon tail fin.
    """
    head_c = (0.0, -0.18, 1.06)
    head_r = (0.194, 0.184, 0.152)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gy_blue": "#2276db",
            "gy_blue_hi": "#4899f5",
            "gy_blue_dk": "#144896",
            "gy_crest": "#1852b5",
            "gy_belly": "#f5e3a8",
            "gy_belly_sh": "#dec886",
            "gy_ivory": "#f7f3e8",
            "gy_crimson": "#d92b3a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="gy_blue",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Armored brow-plate cap deeply seated inside skull
        body.sphere(
            (0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.56),
            0.132,
            0.120,
            0.068,
            "gy_crest",
            segs=10,
            rings=5,
        )
        # Dramatic 3-pronged royal-blue crown crest sweeping UP and BACK from crown
        for dx, dz_off, dy_off, w0, w1, pal_t in (
            (0.0, 0.48, 0.25, 0.088, 0.118, "gy_blue_hi"),
            (0.17, 0.37, 0.26, 0.072, 0.094, "gy_crest"),
            (-0.17, 0.37, 0.26, 0.072, 0.094, "gy_crest"),
        ):
            L.curved_blade(
                body,
                (dx * 0.25, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.52),
                (dx * 0.78, head_c[1] + dy_off * 0.52, head_c[2] + head_r[2] * 0.72 + dz_off * 0.54),
                (dx * 1.24, head_c[1] + dy_off, head_c[2] + head_r[2] * 0.76 + dz_off),
                w0,
                w1,
                0.030,
                pal_t,
                "gy_blue_dk",
                up_hint=Vector((0.0, -1.0, 0.25)),
            )

        # Flared 3-rayed scalloped cheek fins deeply seated in sides of head
        for side in (1, -1):
            body.sphere((0.155 * side, head_c[1] + 0.02, head_c[2] - 0.01), 0.068, 0.068, 0.078, "gy_crest", segs=8, rings=5)
            for f_dz, f_dx, f_dy, fw, pal_ray in (
                (0.10, 0.38, 0.22, 0.088, "gy_blue_hi"),
                (0.01, 0.42, 0.26, 0.094, "gy_belly"),
                (-0.08, 0.36, 0.22, 0.084, "gy_blue_hi"),
            ):
                L.curved_blade(
                    body,
                    (0.135 * side, head_c[1] + 0.02, head_c[2] + f_dz * 0.35),
                    (f_dx * 0.56 * side, head_c[1] + f_dy * 0.50, head_c[2] + f_dz * 0.70),
                    (f_dx * side, head_c[1] + f_dy, head_c[2] + f_dz),
                    fw,
                    fw * 1.18,
                    0.022,
                    pal_ray,
                    "gy_crest",
                    up_hint=Vector((0.0, 0.92, 0.32)),
                )

        # Fierce roaring lower dragon jaw + crimson interior + 4 ivory fangs cleanly below Joe's chin
        jaw_z = head_c[2] - head_r[2] * 0.72
        jaw_arc = [
            (0.165, head_c[1] + 0.02, jaw_z + 0.02),
            (0.125, head_c[1] - 0.11, jaw_z - 0.03),
            (0.000, head_c[1] - 0.17, jaw_z - 0.05),
            (-0.125, head_c[1] - 0.11, jaw_z - 0.03),
            (-0.165, head_c[1] + 0.02, jaw_z + 0.02),
        ]
        L.catmull_tube(
            body,
            jaw_arc,
            [(0.048, 0.042), (0.052, 0.040), (0.048, 0.036), (0.052, 0.040), (0.048, 0.042)],
            segs=8,
            samples=2,
            pal_fn=lambda k, i: "gy_crimson" if i in (0, 1, 7) else ("gy_belly" if i in (3, 4, 5) else "gy_blue"),
            cap_start="gy_blue",
            cap_end="gy_blue",
            up_hint=Vector((0, 0, 1)),
        )
        # 4 sculpted ivory dragon fangs cleanly below Joe's chin line (zero face clip!)
        for side in (1, -1):
            body.cone(
                (0.108 * side, head_c[1] - 0.12, jaw_z - 0.02),
                (0.112 * side, head_c[1] - 0.14, jaw_z + 0.072),
                0.026,
                "gy_ivory",
                segs=6,
            )
            body.cone(
                (0.052 * side, head_c[1] - 0.15, jaw_z - 0.035),
                (0.054 * side, head_c[1] - 0.16, jaw_z + 0.042),
                0.018,
                "gy_ivory",
                segs=5,
            )
            # Sweeping sinuous curved sculpted ivory whisker barbels deeply seated in upper cheek/jaw
            L.catmull_tube(
                body,
                [
                    (0.148 * side, head_c[1] - 0.04, head_c[2] - head_r[2] * 0.62),
                    (0.28 * side, head_c[1] - 0.16, head_c[2] - 0.08),
                    (0.42 * side, head_c[1] - 0.24, head_c[2] - 0.20),
                    (0.48 * side, head_c[1] - 0.21, head_c[2] - 0.40),
                    (0.44 * side, head_c[1] - 0.14, head_c[2] - 0.58),
                    (0.33 * side, head_c[1] - 0.06, head_c[2] - 0.72),
                ],
                [(0.036, 0.034), (0.030, 0.030), (0.024, 0.024), (0.018, 0.018), (0.012, 0.012), (0.006, 0.006)],
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "gy_blue" if k <= 2 else "gy_ivory",
                cap_start="gy_blue",
                cap_end="gy_ivory",
            )

    # MONUMENTAL thick muscular coiled cobalt-blue sea-dragon body with flush golden-cream ventral plates!
    z_c = 0.20
    ctrl = [
        (0.60, 0.84, z_c + 0.10),
        (0.50, 0.46, z_c + 0.01),
        (0.14, 0.10, z_c),
        (-0.34, 0.20, z_c + 0.02),
        (-0.38, 0.64, z_c + 0.10),
        (0.00, 0.72, 0.48),
        (0.00, 0.40, 0.68),
        (0.00, 0.12, 0.83),
        (0.00, -0.06, 0.93),
        (0.00, -0.15, 0.99),
    ]
    rads = [
        (0.072, 0.068),
        (0.146, 0.138),
        (0.190, 0.180),
        (0.208, 0.196),
        (0.206, 0.194),
        (0.198, 0.186),
        (0.185, 0.174),
        (0.168, 0.158),
        (0.146, 0.138),
        (0.122, 0.116),
    ]
    belly_dir = Vector((0.0, -0.82, -0.57)).normalized()

    def gyar_scute_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_dir) > 0.16 or (center.z > 0.50 and nrm.y < -0.26):
            return "gy_belly_sh" if (center.z > 0.44 and k % 3 == 0) else "gy_belly"
        if center.z > 0.50 and nrm.z > 0.55 and k % 2 == 1:
            return "gy_blue_hi"
        return "gy_blue"

    with L.mat_slot(body, "matte"):
        pts, tans = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=18,
            samples=3,
            tag_fn=lambda t: "tail" if t < 0.22 else "body",
            cap_start="gy_blue_dk",
            cap_end="gy_blue",
            pal_pos_fn=gyar_scute_pal,
            up_hint=Vector((0.0, 0.0, 1.0)),
        )
        rv_s = core.catmull([Vector((r[0], r[1], 0.0)) for r in rads], samples=3)

        # Flush sculpted golden-cream ventral scute armor ribs hugging the centered upright chest/neck
        body.tag = "body"
        for idx in range(16, len(pts) - 2, 2):
            p = pts[idx]
            tan = tans[idx]
            rad = rv_s[idx].x
            v_dir = Vector((0.0, -1.0, -0.25))
            v_dir = (v_dir - tan * v_dir.dot(tan))
            if v_dir.length < 1e-4:
                continue
            v_dir.normalize()
            lat = tan.cross(v_dir).normalized()
            sc_pts = [
                p + lat * (-rad * 0.52) + v_dir * (rad * 0.78),
                p + v_dir * (rad * 0.94),
                p + lat * (rad * 0.52) + v_dir * (rad * 0.78),
            ]
            L.catmull_tube(
                body,
                sc_pts,
                [(0.014, 0.022), (0.018, 0.026), (0.014, 0.022)],
                segs=6,
                samples=1,
                pal_fn="gy_belly_sh" if (idx % 4 == 0) else "gy_belly",
                cap_start="gy_belly_sh",
                cap_end="gy_belly_sh",
                up_hint=tan,
            )

        # Bold spiky dorsal ivory ridge fins marching cleanly along the serpent spine!
        for idx in (3, 10, 14, 18, 22, 25):
            if idx < len(pts) - 1:
                body.tag = "tail" if idx < 6 else "body"
                p = pts[idx]
                tan = tans[idx]
                rad = rv_s[idx].x
                d_up = Vector((0.35 if idx == 3 else 0.0, 0.45, 0.90)).normalized()
                d_up = (d_up - tan * d_up.dot(tan))
                if d_up.length < 1e-4:
                    d_up = Vector((0.0, 0.0, 1.0))
                d_up.normalize()
                base_fin = p + d_up * (rad * 0.68)
                body.sphere(base_fin, 0.056, 0.056, 0.056, "gy_blue_dk", segs=8, rings=4)
                s_fin = 0.62 if idx == 3 else 1.0
                for off_t, len_b, w_b in ((-0.03, 0.36 * s_fin, 0.094 * s_fin), (0.04, 0.28 * s_fin, 0.078 * s_fin)):
                    b = base_fin + tan * off_t
                    m = b + d_up * (len_b * 0.52) + tan * (-0.06 * s_fin)
                    t = b + d_up * len_b + tan * (-0.14 * s_fin)
                    L.curved_blade(
                        body,
                        b,
                        m,
                        t,
                        w_b,
                        w_b * 1.18,
                        0.026,
                        "gy_ivory",
                        "gy_ivory",
                        up_hint=tan.cross(d_up).normalized(),
                    )

        # Sweeping fanned 4-lobe caudal dragon tail fin!
        body.tag = "tail"
        t0 = Vector(ctrl[0])
        body.sphere(t0, 0.084, 0.084, 0.084, "gy_crest", segs=8, rings=5)
        for dz_f, dx_f, dy_f, w_f, pal_lobe in (
            (0.26, 0.26, 0.30, 0.135, "gy_crest"),
            (0.09, 0.34, 0.40, 0.165, "gy_belly"),
            (-0.09, 0.34, 0.40, 0.165, "gy_belly"),
            (-0.24, 0.26, 0.30, 0.135, "gy_crest"),
        ):
            L.curved_blade(
                body,
                t0 - Vector((0.03, 0.02, 0.0)),
                t0 + Vector((dx_f * 0.55, dy_f * 0.55, dz_f * 0.55)),
                t0 + Vector((dx_f, dy_f, dz_f)),
                w_f,
                w_f * 1.42,
                0.022,
                pal_lobe,
                "gy_blue_dk",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )

    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.22)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.55, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.30, z_c), (0.02, 0.20, 0.46)),
        ("Body", "Root", p_seam, (0.0, -0.15, 0.96)),
        ("Head", "Body", (0.0, -0.15, 0.96), (0.0, head_c[1], head_c[2] + head_r[2])),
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
    """Plump, richly jewel-faceted, squishy lilac-lavender Gen-1 Ditto morphing slime blob:
    continuous undulating 5-lobe puddle base skirt, soft symmetrical rounded arm-nubs,
    charming wavy crown lobes framing Joe's face cleanly, and crisp glossy-matte sheen.
    """
    fc = (0.0, -0.055, 0.325)
    fr = (0.220, 0.210, 0.180)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "dit_main": "#c396e4",
            "dit_hi": "#dcb9f6",
            "dit_lt": "#ebd2fc",
            "dit_dk": "#9365b8",
            "dit_mid": "#ae7fd2",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
    )
    body.tag = "body"
    segs = 32

    def blob_ring(z: float, cy: float, rx: float, ry: float, skirt_amp: float, crown_amp: float = 0.0):
        pts = []
        for i in range(segs):
            # th = -pi/2 at i=0 (front-center x=0, y=-1); phi=0 at front-center for exact L/R symmetry
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            phi = 2.0 * math.pi * i / segs
            ca, sa = math.cos(th), math.sin(th)
            # Symmetric organic multi-lobe puddle skirt (front-side, wide flank, and rear lobes)
            lobe_wave = (
                0.52 * math.cos(3.0 * phi)
                + 0.34 * math.cos(5.0 * phi)
                - 0.18 * math.cos(2.0 * phi)
                + 0.14 * math.cos(4.0 * phi)
            )
            w = 1.0 + skirt_amp * lobe_wave
            zc = max(0.0, z + crown_amp * (0.72 * (1.0 - math.cos(2.0 * phi)) + 0.28 * math.cos(4.0 * phi)))
            pts.append(Vector((ca * rx * w, cy + sa * ry * w, zc)))
        return pts

    # Rich 17-ring x 32-seg continuous jewel-faceted slime mound with wide undulating puddle skirt & wavy crown
    with L.mat_slot(body, "gloss"):
        ring_specs = [
            (0.000, 0.022, 0.455, 0.350, 0.185, 0.000),
            (0.022, 0.022, 0.472, 0.365, 0.195, 0.002),
            (0.052, 0.020, 0.452, 0.350, 0.165, 0.003),
            (0.090, 0.018, 0.408, 0.318, 0.120, 0.003),
            (0.136, 0.014, 0.372, 0.292, 0.080, 0.002),
            (0.188, 0.010, 0.344, 0.268, 0.046, 0.000),
            (0.244, 0.008, 0.320, 0.244, 0.022, 0.002),
            (0.298, 0.000, 0.302, 0.256, 0.018, 0.006),
            (0.352, -0.006, 0.284, 0.248, 0.022, 0.014),
            (0.404, 0.002, 0.260, 0.228, 0.042, 0.024),
            (0.450, 0.008, 0.226, 0.190, 0.068, 0.032),
            (0.490, 0.012, 0.184, 0.156, 0.082, 0.034),
            (0.524, 0.014, 0.136, 0.114, 0.076, 0.026),
            (0.550, 0.016, 0.082, 0.068, 0.052, 0.015),
            (0.568, 0.016, 0.038, 0.032, 0.024, 0.006),
        ]
        rings = [blob_ring(z, cy, rx, ry, sa, ca) for z, cy, rx, ry, sa, ca in ring_specs]

        def _ditto_pal(k: int, _i: int) -> str:
            if k <= 1:
                return "dit_dk"
            if k <= 4:
                return "dit_mid"
            if k >= 11:
                return "dit_lt"
            if k >= 8:
                return "dit_hi"
            return "dit_main"

        vr = body.loft(rings, _ditto_pal, closed=True, cap_start="dit_dk")
        body.fan(vr[-1], Vector((0.0, 0.016, 0.578)), "dit_lt")

        # Charming soft wavy crown lobes framing the top silhouette cleanly
        for side in (1, -1):
            body.sphere((0.125 * side, 0.012, 0.500), 0.112, 0.098, 0.072, "dit_lt", segs=14, rings=7)
        body.sphere((0.0, 0.022, 0.530), 0.110, 0.098, 0.068, "dit_lt", segs=14, rings=7)

        # Soft playful rounded arm-nubs emerging organically at mid-body on both sides
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.250 * side, -0.015, 0.295), 0.105, 0.095, 0.098, "dit_main", segs=12, rings=6)
            body.tag = tag
            L.catmull_tube(
                body,
                [
                    (0.240 * side, -0.018, 0.295),
                    (0.345 * side, -0.028, 0.318),
                    (0.428 * side, -0.040, 0.358),
                    (0.464 * side, -0.045, 0.382),
                ],
                [(0.102, 0.094), (0.092, 0.086), (0.074, 0.070), (0.044, 0.044)],
                segs=14,
                samples=3,
                pal_fn=lambda k, _i: "dit_lt" if k >= 7 else ("dit_hi" if k >= 4 else "dit_main"),
                cap_start="dit_main",
                cap_end="dit_lt",
            )
            body.sphere((0.464 * side, -0.045, 0.382), 0.048, 0.046, 0.046, "dit_lt", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, -0.01, 0.44)),
        ("Head", "Body", (0.0, -0.01, 0.44), (0.0, 0.0, 0.58)),
        ("Tail", "Body", (0.0, 0.18, 0.16), (0.0, 0.32, 0.14)),
        ("Arm.L", "Body", (0.245, -0.018, 0.295), (0.468, -0.045, 0.382)),
        ("Arm.R", "Body", (-0.245, -0.018, 0.295), (-0.468, -0.045, 0.382)),
        ("Leg.L", "Root", (0.14, 0.0, 0.12), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.12), (-0.14, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# --------------------------------------------------------------------------------------
# 7-10. EEVEELUTIONS (#133-#136) — Graceful quadruped fox/canine builds
# --------------------------------------------------------------------------------------
def build_vaporeonjoe_v34(spec: dict):
    """Graceful high-detail Gen-1 Vaporeon: sleek athletic aquatic cerulean-blue fox-mermaid body,
    wide flared pure-white ruffled neck-collar frill wrapping smoothly around neck/shoulders,
    sweeping wide pale-yellow webbed ear-fins & central head crest fin seated deeply in skull,
    sculpted dark-navy dorsal spine ridge flowing down back into a HUGE curving aquatic mermaid
    tail ending in a wide split whale-tail fluke visible from both front & 3/4, and supple paws.
    """
    head_c = (0.0, -0.34, 0.58)
    head_r = (0.148, 0.142, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "vap_fin": "#f5e388",
            "vap_fin_dk": "#d8be5a",
            "vap_navy": "#173c74",
            "vap_lt": "#6ab8f2",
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

    def _webbed_sheet(root_pts, tip_pts, thick_root: float, thick_tip: float, pal_sheet: str, pal_edge: str, rows: int = 4, sub: int = 2):
        rp = core.catmull(root_pts, samples=sub)
        tp = core.catmull(tip_pts, samples=sub)
        cols = len(rp)
        grid = []
        for r in range(rows + 1):
            v = r / rows
            row = []
            for j in range(cols):
                p = rp[j].lerp(tp[j], v)
                across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
                along = tp[j] - rp[j]
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector((0.0, -1.0, 0.0))
                n.normalize()
                row.append((p, n))
            grid.append(row)
        half_t = [0.5 * (thick_root + (thick_tip - thick_root) * (r / rows)) for r in range(rows + 1)]
        top = [[body.vert(p + n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        bot = [[body.vert(p - n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        for r in range(rows):
            for j in range(cols - 1):
                body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), pal_sheet)
                body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), pal_sheet)
        for j in range(cols - 1):
            body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_edge)
            body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_sheet)
        for r in range(rows):
            body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_edge)
            body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_edge)

    # Sweeping wide pale-yellow webbed ear-fins & central webbed head crest fin seated deeply in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            e_root = [
                (0.065 * side, head_c[1] + 0.01, head_c[2] + 0.07),
                (0.072 * side, head_c[1] + 0.01, head_c[2] + 0.03),
                (0.072 * side, head_c[1] + 0.01, head_c[2] - 0.01),
                (0.068 * side, head_c[1] + 0.01, head_c[2] - 0.04),
            ]
            e_tip = [
                (0.47 * side, head_c[1] + 0.13, head_c[2] + 0.27),
                (0.52 * side, head_c[1] + 0.15, head_c[2] + 0.18),
                (0.49 * side, head_c[1] + 0.14, head_c[2] + 0.08),
                (0.38 * side, head_c[1] + 0.11, head_c[2] + 0.00),
            ]
            _webbed_sheet(e_root, e_tip, 0.022, 0.008, "vap_fin", "main", rows=4, sub=2)
            # Sculpted cerulean/navy fin spine ribs framing the pale-yellow webbed ear-fin
            for frac, rad_b, rad_t in ((0.0, 0.022, 0.007), (0.5, 0.015, 0.005), (1.0, 0.020, 0.007)):
                p0 = Vector(e_root[0]).lerp(Vector(e_root[-1]), frac)
                p2 = Vector(e_tip[0]).lerp(Vector(e_tip[-1]), frac)
                p1 = p0.lerp(p2, 0.5) + Vector((0.0, -0.01, 0.025))
                L.catmull_tube(body, [p0, p1, p2], [(rad_b, rad_b), (rad_b * 0.72, rad_b * 0.72), (rad_t, rad_t)], segs=6, samples=2, pal_fn="main" if frac < 0.8 else "vap_navy", cap_start="main", cap_end="vap_navy")

        # Central webbed head crest fin (graceful curved fan seated deeply into crown)
        c_root = [
            (0.0, head_c[1] - 0.02, hz - 0.05),
            (0.0, head_c[1] + 0.04, hz - 0.04),
            (0.0, head_c[1] + 0.09, hz - 0.06),
        ]
        c_tip = [
            (0.0, head_c[1] + 0.03, hz + 0.24),
            (0.0, head_c[1] + 0.13, hz + 0.25),
            (0.0, head_c[1] + 0.19, hz + 0.13),
        ]
        _webbed_sheet(c_root, c_tip, 0.020, 0.008, "vap_fin", "main", rows=4, sub=2)
        L.catmull_tube(
            body,
            [c_root[0], Vector(c_root[0]).lerp(Vector(c_tip[0]), 0.55) + Vector((0.0, -0.01, 0.02)), c_tip[0]],
            [(0.020, 0.020), (0.014, 0.014), (0.006, 0.006)],
            segs=6,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="vap_navy",
        )

    # Seamless sleek athletic cerulean-blue fox-mermaid body flowing continuously into HUGE curving mermaid tail!
    torso_z = 0.30
    body_r = 0.205
    y_chest, y_rump = -0.20, 0.24
    spine_ctrl = [
        (0.0, y_chest - 0.10, torso_z + 0.08),
        (0.0, y_chest, torso_z + 0.04),
        (0.0, -0.05, torso_z + 0.01),
        (0.0, 0.10, torso_z + 0.00),
        (0.0, y_rump, torso_z + 0.01),
        (0.0, 0.42, 0.24),
        (0.0, 0.60, 0.34),
        (0.0, 0.64, 0.54),
        (0.0, 0.55, 0.72),
    ]
    spine_rads = [
        (body_r * 0.62, body_r * 0.56),
        (body_r * 1.12, body_r * 0.98),
        (body_r * 0.90, body_r * 0.80),
        (body_r * 0.92, body_r * 0.82),
        (body_r * 1.04, body_r * 0.90),
        (0.140, 0.126),
        (0.104, 0.096),
        (0.072, 0.068),
        (0.044, 0.042),
    ]
    with L.mat_slot(body, "matte"):
        pts_st, tans_st = L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=3,
            tag_fn=lambda t: "tail" if t > 0.50 else "body",
            pal_pos_fn=lambda k, _i, center, pos: "vap_lt" if (center.y < -0.10 and (pos - center).normalized().y < -0.25 and (pos - center).normalized().z < 0.20) else "main",
            cap_start="main",
            cap_end="vap_navy",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts_st)) if i / max(1, len(pts_st) - 1) > 0.50)
        w_seam = L._curve_arc_weight_fn(pts_st, seam_i, half_w=0.22, b_lo="Body", b_hi="Tail")

        body.tag = "body"
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.54)
        L.neck_bridge(body, neck_b, body_r * 0.66, body_r * 0.58, head_c, (1, 1, 1), "main", head_r=head_r)

        # Wide flared pure-white ruffled neck-collar frill wrapping continuously around neck & shoulders
        collar_c = Vector((0.0, -0.25, 0.445))
        n_ang = 28
        top_rings = []
        bot_rings = []
        radii_fracs = (0.28, 0.52, 0.78, 1.00)
        for rf in radii_fracs:
            tr, br = [], []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                scallop = 1.0 + 0.14 * (rf ** 1.3) * math.cos(7.0 * (th + math.pi / 2))
                rx_f = 0.375 * rf * scallop
                ry_f = 0.290 * rf * scallop
                z_drape = (-0.075 if sa < 0 else 0.025) * abs(sa) * rf
                z_wave = 0.026 * (rf ** 1.2) * math.sin(7.0 * (th + math.pi / 2))
                thick_h = 0.024 * (1.0 - 0.68 * rf)
                px = collar_c.x + ca * rx_f
                py = collar_c.y + sa * ry_f
                pz = collar_c.z + z_drape + z_wave
                tr.append(Vector((px, py, pz + thick_h)))
                br.append(Vector((px, py, pz - thick_h)))
            top_rings.append(tr)
            bot_rings.append(br)
        collar_rings = top_rings + list(reversed(bot_rings))
        body.loft(collar_rings, lambda _k, _i: "hi", closed=True)

    # Supple aquatic cerulean-blue paws grounded at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.84, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.84, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.88, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.88, y_rump - 0.05),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.058, 0.034, "main", "main", pal_claw="vap_claw", claw_count=3)

    # Broad sculpted dark-navy dorsal spine fin-plates flowing smoothly down back and up the outer rising tail
    with L.mat_slot(body, "matte"):
        ridge_indices = (5, 7, 9, 11, 13, 18, 20, 22)
        for k, idx in enumerate(ridge_indices):
            if idx >= len(pts_st) - 1:
                continue
            body.tag = "tail" if idx >= seam_i else "body"
            p = pts_st[idx]
            tan = tans_st[idx]
            up_v = tan.cross(Vector((1.0, 0.0, 0.0))).normalized()
            if idx <= 13:
                if up_v.z < 0.0:
                    up_v = -up_v
            else:
                if up_v.y < 0.0:
                    up_v = -up_v
            b_pt = p + up_v * 0.06
            m_pt = b_pt + up_v * (0.095 - 0.004 * k) + tan * 0.035
            t_pt = b_pt + up_v * (0.165 - 0.006 * k) + tan * 0.085
            L.curved_blade(body, b_pt, m_pt, t_pt, 0.092, 0.068, 0.028, "vap_navy", "vap_navy", up_hint=Vector((1.0, 0.0, 0.0)))

        # Graceful sweeping crescent split whale-tail fluke (prominently visible from BOTH front & 3/4!)
        body.tag = "tail"
        fb = Vector(spine_ctrl[-1])
        body.sphere(fb, 0.050, 0.048, 0.046, "vap_navy", segs=8, rings=5)
        for side in (1, -1):
            fluke_root = [
                fb + Vector((0.014 * side, -0.025, -0.015)),
                fb + Vector((0.028 * side, 0.005, 0.005)),
                fb + Vector((0.016 * side, 0.030, 0.020)),
            ]
            fluke_tip = [
                fb + Vector((0.36 * side, -0.14, 0.08)),
                fb + Vector((0.46 * side, -0.02, 0.17)),
                fb + Vector((0.32 * side, 0.10, 0.23)),
            ]
            _webbed_sheet(fluke_root, fluke_tip, 0.032, 0.009, "main", "vap_navy", rows=5, sub=2)
            L.catmull_tube(
                body,
                [fb, fb + Vector((0.20 * side, -0.08, 0.08)), fb + Vector((0.43 * side, -0.05, 0.16))],
                [(0.024, 0.022), (0.016, 0.015), (0.007, 0.007)],
                segs=6,
                samples=2,
                pal_fn="vap_navy",
                cap_start="vap_navy",
                cap_end="vap_navy",
            )

    t0 = (0.0, y_rump + 0.06, torso_z - 0.01)
    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.62, 0.62)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (body_r * 0.80, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.08, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"body": w_seam, "tail": w_seam})


def build_jolteonjoe_v34(spec: dict):
    """Electrifying high-detail Gen-1 Jolteon: agile crouched vivid-yellow lightning-fox torso,
    dramatic multi-layered spiky pure-white lightning-bolt neck ruff wrapping richly around chest
    & shoulders (zero clipping with Joe's face!), tall sharp pointed yellow ears with dark-charcoal
    inner hollows seated deeply into skull, athletic crouched legs & dark-clawed paws, and a
    dramatic faceted sunburst of sharp yellow lightning-quills fanning out from back & rump.
    """
    head_c = (0.0, -0.34, 0.56)
    head_r = (0.148, 0.142, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "jolt_white": "#fafbfe",
            "jolt_white_sh": "#dfe5f0",
            "jolt_charcoal": "#242228",
            "jolt_gold_lt": "#ffe868",
            "jolt_amber": "#cf9e14",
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

    def _sharp_quill(base, mid, tip, w_base: float, w_mid: float, thick: float, pal_top: str, pal_bot: str, up_hint: Vector = Vector((0, 0, 1))):
        L.curved_blade(body, base, mid, tip, w_base, w_mid, thick, pal_top, pal_bot, up_hint=up_hint)

    # Tall sharp pointed yellow ears with dark-charcoal inner hollows seated deeply inside skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.b6a_fox_ear(body, (0.072, head_c[1] + 0.02, hz - 0.045), side, 0.46, 0.145, 0.155, 0.07, "main", "jolt_charcoal", bow=0.024)
            # Subtle jagged outer lightning-bolt ear notch rooted inside ear blade
            for t_e, sp_l, sp_w in ((0.44, 0.095, 0.038), (0.72, 0.080, 0.030)):
                eb = Vector(((0.072 + 0.155 * t_e + 0.02) * side, head_c[1] + 0.02 + 0.07 * t_e, hz - 0.045 + 0.46 * t_e))
                em = eb + Vector((sp_l * 0.52 * side, 0.02, sp_l * 0.25))
                et = eb + Vector((sp_l * side, 0.04, sp_l * 0.58))
                _sharp_quill(eb, em, et, sp_w, sp_w * 0.85, 0.022, "jolt_gold_lt", "main", up_hint=Vector((0, 1, 0.2)))

            # Compact swept-back cheek tufts (hugging back of jawline, zero whisker needles!)
            for dz, ln, w_q in ((-0.025, 0.12, 0.048), (0.030, 0.14, 0.052)):
                qb = Vector((0.095 * side, head_c[1] + 0.04, head_c[2] + dz))
                qm = Vector((0.15 * side, head_c[1] + 0.10, head_c[2] + dz + ln * 0.18))
                qt = Vector((0.20 * side, head_c[1] + 0.17, head_c[2] + dz + ln * 0.42))
                _sharp_quill(qb, qm, qt, w_q, w_q * 0.85, 0.024, "jolt_gold_lt", "main", up_hint=Vector((0, 0.4, 0.9)))

    # Agile crouched vivid-yellow lightning-fox torso
    body.tag = "body"
    torso_z = 0.295
    body_r = 0.212
    y_chest, y_rump = -0.20, 0.24
    spine = [
        (y_chest - 0.10, torso_z + 0.07, body_r * 0.62, body_r * 0.56),
        (y_chest, torso_z + 0.02, body_r * 1.18, body_r * 0.98),
        (-0.05, torso_z - 0.01, body_r * 0.98, body_r * 0.84),
        (0.09, torso_z + 0.00, body_r * 0.96, body_r * 0.82),
        (y_rump - 0.04, torso_z + 0.02, body_r * 1.16, body_r * 0.96),
        (y_rump + 0.08, torso_z + 0.01, body_r * 0.86, body_r * 0.72),
    ]
    segs_t = 16
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / segs_t), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / segs_t))) for i in range(segs_t)]
        for sy, sz, rx, rz in spine
    ]
    with L.mat_slot(body, "matte"):
        body.loft(rings, "main", cap_start="main", cap_end="main")
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.50)
        L.neck_bridge(body, neck_b, body_r * 0.68, body_r * 0.58, head_c, (1, 1, 1), "main", head_r=head_r)

        # Dramatic multi-layered spiky pure-white lightning-bolt neck ruff wrapping richly around chest & shoulders
        collar_c = Vector((0.0, -0.25, 0.435))
        body.sphere((collar_c.x, collar_c.y, collar_c.z - 0.01), 0.160, 0.136, 0.068, "jolt_white", segs=14, rings=6)
        # Tier 1: Lower outer chest-draping & shoulder-flaring bold spikes (16 blades)
        for i in range(16):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 16
            ca, sa = math.cos(ang), math.sin(ang)
            is_long = (i % 2 == 0)
            front_bias = max(0.0, -sa)
            back_lift = max(0.0, sa) * 0.075
            r_out = (0.37 if is_long else 0.30) + 0.05 * front_bias
            z_drop = -0.16 * front_bias - (0.06 if is_long else 0.08) + back_lift
            p0 = Vector((ca * 0.09, collar_c.y + sa * 0.08, collar_c.z + back_lift * 0.3))
            p1 = Vector((ca * (r_out * 0.58), collar_c.y + sa * (r_out * 0.48), collar_c.z + z_drop * 0.45 + back_lift * 0.5))
            p2 = Vector((ca * r_out, collar_c.y + sa * (r_out * 0.82), collar_c.z + z_drop))
            _sharp_quill(p0, p1, p2, 0.088 if is_long else 0.072, 0.104 if is_long else 0.082, 0.026, "jolt_white", "jolt_white_sh")
        # Tier 2: Mid staggered radiating spikes (14 blades)
        for i in range(14):
            ang = -math.pi / 2 + math.pi / 14 + 2.0 * math.pi * i / 14
            ca, sa = math.cos(ang), math.sin(ang)
            front_bias = max(0.0, -sa)
            back_lift = max(0.0, sa) * 0.070
            r_out = 0.29 + 0.04 * front_bias
            z_drop = -0.09 * front_bias - 0.02 + back_lift
            p0 = Vector((ca * 0.09, collar_c.y + sa * 0.08, collar_c.z + 0.016 + back_lift * 0.3))
            p1 = Vector((ca * (r_out * 0.56), collar_c.y + sa * (r_out * 0.46), collar_c.z + 0.01 + z_drop * 0.45 + back_lift * 0.5))
            p2 = Vector((ca * r_out, collar_c.y + sa * (r_out * 0.80), collar_c.z + z_drop))
            _sharp_quill(p0, p1, p2, 0.068, 0.078, 0.022, "jolt_white", "jolt_white_sh")
        # Tier 3: Upper neck-framing spikes (12 crisp spikes strictly below Joe's chin)
        for i in range(12):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 12
            ca, sa = math.cos(ang), math.sin(ang)
            front_bias = max(0.0, -sa)
            r_out = 0.21 + 0.02 * front_bias
            z_off = -0.05 * front_bias + 0.025 * (1.0 - front_bias)
            p0 = Vector((ca * 0.08, collar_c.y + sa * 0.07, collar_c.z + 0.022))
            p1 = Vector((ca * (r_out * 0.55), collar_c.y + sa * (r_out * 0.46), collar_c.z + 0.022 + z_off * 0.5))
            p2 = Vector((ca * r_out, collar_c.y + sa * (r_out * 0.78), collar_c.z + 0.022 + z_off))
            _sharp_quill(p0, p1, p2, 0.056, 0.062, 0.018, "jolt_white", "jolt_white_sh")

    # Athletic crouched legs & dark-clawed paws
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.88, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.88, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.92, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.92, y_rump - 0.05),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.01), 0.082, 0.088, 0.086, "jolt_amber" if not is_f else "main", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.064, 0.035, "main", "main", pal_claw="jolt_charcoal", claw_count=3)
        body.tag = tag
        _sharp_quill(
            (lx * side * 0.95, ly, 0.14),
            (lx * side * 1.02, ly + 0.07, 0.17),
            (lx * side * 1.08, ly + 0.14, 0.22),
            0.046, 0.050, 0.018, "main", "jolt_amber", up_hint=Vector((0, 0, 1)),
        )

    # Cohesive dorsal mane quills + dramatic faceted sunburst of sharp yellow lightning-quills fanning from back & rump
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            for dy_t, dz_t, ln, x_out in ((-0.08, 0.12, 0.24, 0.12), (0.02, 0.14, 0.28, 0.16), (0.12, 0.13, 0.30, 0.19)):
                p0 = Vector((body_r * 0.28 * side, dy_t, torso_z + dz_t * 0.55))
                p1 = Vector(((body_r * 0.38 + x_out * 0.5) * side, dy_t + ln * 0.44, torso_z + dz_t + ln * 0.30))
                p2 = Vector(((body_r * 0.40 + x_out) * side, dy_t + ln * 0.88, torso_z + dz_t + ln * 0.52))
                _sharp_quill(p0, p1, p2, 0.076, 0.084, 0.026, "jolt_gold_lt", "main", up_hint=Vector((0.25 * side, 0.0, 1.0)))
        for dy_t, ln in ((-0.10, 0.22), (0.01, 0.26), (0.12, 0.29)):
            p0 = Vector((0.0, dy_t, torso_z + body_r * 0.50))
            p1 = Vector((0.0, dy_t + ln * 0.44, torso_z + body_r * 0.72 + ln * 0.42))
            p2 = Vector((0.0, dy_t + ln * 0.88, torso_z + body_r * 0.78 + ln * 0.84))
            _sharp_quill(p0, p1, p2, 0.080, 0.088, 0.028, "jolt_gold_lt", "main", up_hint=Vector((1, 0, 0)))

    body.tag = "tail"
    rump_c = Vector((0.0, y_rump + 0.01, torso_z + 0.01))
    with L.mat_slot(body, "matte"):
        body.sphere(rump_c, 0.126, 0.132, 0.114, "main", segs=10, rings=6)
        # Inner tall sunburst arc (5 bold sharp lightning quills)
        for ang_deg, ln, z_lift_q in ((-40, 0.38, 0.27), (-20, 0.43, 0.34), (0, 0.46, 0.38), (20, 0.43, 0.34), (40, 0.38, 0.27)):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.04, -0.02, 0.02))
            p2 = rump_c + Vector((math.sin(a) * 0.30, ln * math.cos(a * 0.4), z_lift_q))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, 0.02, 0.03))
            _sharp_quill(p0, p1, p2, 0.092, 0.102, 0.030, "jolt_gold_lt", "main", up_hint=Vector((0.3 * math.sin(a), 0.2, 1.0)))
        # Mid wide sunburst arc (7 bold flared lightning quills)
        for ang_deg, ln, z_lift_q in ((-58, 0.34, 0.10), (-36, 0.41, 0.18), (-15, 0.46, 0.23), (0, 0.49, 0.25), (15, 0.46, 0.23), (36, 0.41, 0.18), (58, 0.34, 0.10)):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.05, 0.0, 0.0))
            p2 = rump_c + Vector((math.sin(a) * 0.36, ln * math.cos(a * 0.45), z_lift_q))
            p1 = p0.lerp(p2, 0.5)
            _sharp_quill(p0, p1, p2, 0.084, 0.092, 0.028, "main", "jolt_amber", up_hint=Vector((0.2 * math.sin(a), 0.0, 1.0)))
        # Lower rear sunburst arc (6 horizontal/downward-angled quills)
        for ang_deg, ln, z_lift_q in ((-50, 0.31, -0.02), (-26, 0.38, 0.03), (-9, 0.41, 0.07), (9, 0.41, 0.07), (26, 0.38, 0.03), (50, 0.31, -0.02)):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.04, 0.01, -0.02))
            p2 = rump_c + Vector((math.sin(a) * 0.32, ln * math.cos(a * 0.4), z_lift_q))
            p1 = p0.lerp(p2, 0.5)
            _sharp_quill(p0, p1, p2, 0.074, 0.082, 0.026, "main", "jolt_amber", up_hint=Vector((0.0, 0.0, 1.0)))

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
        ("Tail", "Body", (0.0, y_rump + 0.02, torso_z + 0.01), (0.0, 0.62, 0.54)),
        ("Arm.L", "Root", (body_r * 0.76, y_chest + 0.05, torso_z - 0.02), (body_r * 0.76, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.76, y_chest + 0.05, torso_z - 0.02), (-body_r * 0.76, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.82, y_rump - 0.05, torso_z - 0.02), (body_r * 0.82, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.82, y_rump - 0.05, torso_z - 0.02), (-body_r * 0.82, y_rump - 0.08, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"tail": _jolt_tail_w})


def build_eeveelution_ob(spec: dict):
    """Irresistibly adorable, plush warm-chestnut-brown Gen-1 Eevee (v34/v35 Eeveelution quality):
    sleek quadruped fox-kit proportions, lush voluminous layered cream-white ruffled cloud-collar
    mane wrapping neck & chest, large expressive swept rabbit-fox ears with deep dark-chocolate inner
    hollows deeply seated in skull, cute 3-toed dark-pawed legs, and a big fluffy cream-tipped
    bushy fox tail.
    """
    head_c = (0.0, -0.34, 0.56)
    head_r = (0.148, 0.142, 0.124)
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
            "eev_paw": "#5c361a",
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

    # Large expressive swept rabbit-fox ears with deep dark-chocolate inner hollows seated deeply in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            eb = Vector((0.068 * side, head_c[1] + 0.015, hz - 0.048))
            em1 = eb + Vector((0.062 * side, 0.020, 0.135))
            em2 = eb + Vector((0.140 * side, 0.042, 0.275))
            et = eb + Vector((0.205 * side, 0.068, 0.395))
            e_rings = []
            for p_e, w_e, t_e in (
                (eb, 0.092, 0.038),
                (em1, 0.144, 0.048),
                (em2, 0.126, 0.038),
                (eb.lerp(et, 0.86), 0.064, 0.024),
            ):
                e_rings.append(
                    [
                        p_e + Vector((w_e * 0.50 * side, 0.008, 0.0)),
                        p_e + Vector((w_e * 0.15 * side, 0.026, 0.0)),
                        p_e + Vector((-w_e * 0.50 * side, 0.008, 0.0)),
                        p_e + Vector((-w_e * 0.18 * side, -t_e * 0.35, 0.0)),
                        p_e + Vector((w_e * 0.18 * side, -t_e * 0.35, 0.0)),
                    ]
                )
            vr_ear = body.loft(e_rings, "eev_brown", cap_start="eev_brown")
            body.fan(vr_ear[-1], et, "eev_brown")
            # Deep dark-chocolate inner ear hollow cleanly framed inside outer chestnut rim
            L.curved_blade(
                body,
                eb + Vector((0.012 * side, -0.014, 0.042)),
                em1.lerp(em2, 0.45) + Vector((0.012 * side, -0.018, 0.01)),
                eb.lerp(et, 0.82) + Vector((0.0 * side, -0.012, -0.01)),
                0.072,
                0.096,
                0.020,
                "eev_ear_in",
                "eev_ear_in",
                up_hint=Vector((0.0, 1.0, 0.28)),
            )

        # Cute soft warm-chestnut forehead fur tuft sweeping cleanly above Joe's brow
        tuft_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.68))
        body.sphere(tuft_root, 0.064, 0.066, 0.050, "eev_brown", segs=10, rings=5)
        body.fur_plume(
            tuft_root + Vector((0.0, -0.01, 0.0)),
            Vector((0.014, head_c[1] - 0.02, hz + 0.075)),
            Vector((0.036, head_c[1] + 0.04, hz + 0.135)),
            0.100,
            0.078,
            "eev_brown",
            "eev_brown_lt",
            segs=6,
        )
        for side in (1, -1):
            body.fur_plume(
                tuft_root + Vector((0.012 * side, 0.01, -0.005)),
                Vector((0.046 * side, head_c[1] + 0.03, hz + 0.055)),
                Vector((0.072 * side, head_c[1] + 0.08, hz + 0.098)),
                0.082,
                0.064,
                "eev_brown",
                "eev_brown_lt",
                segs=5,
            )

    # Sleek quadruped fox-kit torso
    body.tag = "body"
    torso_z = 0.295
    body_r = 0.205
    y_chest, y_rump = -0.20, 0.23
    spine_ctrl = [
        (0.0, y_chest - 0.09, torso_z + 0.07),
        (0.0, y_chest, torso_z + 0.025),
        (0.0, -0.05, torso_z - 0.005),
        (0.0, 0.09, torso_z + 0.005),
        (0.0, y_rump - 0.03, torso_z + 0.02),
        (0.0, y_rump + 0.09, torso_z + 0.005),
    ]
    spine_rads = [
        (body_r * 0.62, body_r * 0.56),
        (body_r * 1.16, body_r * 0.98),
        (body_r * 0.98, body_r * 0.85),
        (body_r * 0.96, body_r * 0.84),
        (body_r * 1.14, body_r * 0.95),
        (body_r * 0.80, body_r * 0.68),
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
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.50)
        L.neck_bridge(body, neck_b, body_r * 0.68, body_r * 0.58, head_c, (1, 1, 1), "eev_brown", pal_front="eev_cream", head_r=head_r)

        # LUSH VOLUMINOUS LAYERED CREAM-WHITE RUFFLED CLOUD-COLLAR MANE wrapping neck & chest
        collar_c = Vector((0.0, -0.235, 0.432))
        n_ang = 24
        cloud_rings = []
        for rf, z_bias in (
            (0.45, 0.055),
            (0.80, 0.036),
            (1.00, -0.010),
            (0.84, -0.072),
            (0.48, -0.105),
        ):
            ring = []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                front_drop = max(0.0, -sa)
                back_lift = max(0.0, sa)
                lobe = 1.0 + 0.11 * (rf ** 1.1) * abs(math.cos(4.0 * (th + math.pi / 2)))
                rx_m = 0.228 * rf * lobe + 0.022 * rf * front_drop
                ry_m = 0.194 * rf * lobe + 0.022 * rf * front_drop
                pz = collar_c.z + z_bias - 0.105 * front_drop * rf + 0.045 * back_lift * rf
                ring.append(Vector((ca * rx_m, collar_c.y + sa * ry_m, pz)))
            cloud_rings.append(ring)
        body.loft(
            cloud_rings,
            lambda k, _i: "eev_cream_hi" if k == 1 else ("eev_cream_sh" if k >= 3 else "eev_cream"),
            closed=True,
        )

        # Pillowy cloud-puff shoulder, chest & nape lobes (strictly L/R symmetric & well below Joe's chin)
        puff_specs = [
            ((0.0, -0.348, 0.345), 0.138, 0.114, 0.106, "eev_cream_hi"),
            ((0.0, -0.332, 0.270), 0.112, 0.096, 0.088, "eev_cream"),
            ((0.122, -0.322, 0.365), 0.125, 0.110, 0.104, "eev_cream_hi"),
            ((-0.122, -0.322, 0.365), 0.125, 0.110, 0.104, "eev_cream_hi"),
            ((0.228, -0.252, 0.390), 0.134, 0.128, 0.115, "eev_cream"),
            ((-0.228, -0.252, 0.390), 0.134, 0.128, 0.115, "eev_cream"),
            ((0.218, -0.145, 0.420), 0.124, 0.120, 0.108, "eev_cream"),
            ((-0.218, -0.145, 0.420), 0.124, 0.120, 0.108, "eev_cream"),
            ((0.156, -0.292, 0.295), 0.108, 0.102, 0.095, "eev_cream_sh"),
            ((-0.156, -0.292, 0.295), 0.108, 0.102, 0.095, "eev_cream_sh"),
            ((0.118, -0.070, 0.455), 0.118, 0.112, 0.102, "eev_cream_hi"),
            ((-0.118, -0.070, 0.455), 0.118, 0.112, 0.102, "eev_cream_hi"),
            ((0.0, -0.060, 0.470), 0.130, 0.112, 0.104, "eev_cream"),
        ]
        for pc, prx, pry, prz, ppal in puff_specs:
            body.sphere(pc, prx, pry, prz, ppal, segs=10, rings=6)
        # Soft layered downward-draping cream chest bib tufts
        body.fur_plume((0.0, -0.32, 0.36), (0.0, -0.40, 0.28), (0.0, -0.35, 0.17), 0.18, 0.12, "eev_cream", "eev_cream_hi", segs=6)
        for side in (1, -1):
            body.fur_plume((0.07 * side, -0.32, 0.37), (0.11 * side, -0.38, 0.29), (0.10 * side, -0.34, 0.21), 0.14, 0.10, "eev_cream_hi", "eev_cream", segs=5)

        # Soft sweeping fur tufts hugging the cloud-collar contour
        for i in range(8):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 8
            ca, sa = math.cos(ang), math.sin(ang)
            front_b = max(0.0, -sa)
            back_b = max(0.0, sa)
            b_pt = Vector((ca * 0.17, collar_c.y + sa * 0.15, collar_c.z - 0.04 * front_b + 0.02 * back_b))
            m_pt = Vector((ca * (0.28 + 0.03 * front_b), collar_c.y + sa * 0.24, collar_c.z - 0.08 * front_b + 0.03 * back_b))
            t_pt = Vector((ca * (0.32 + 0.02 * front_b), collar_c.y + sa * 0.27 + 0.02, collar_c.z - 0.13 * front_b + 0.05 * back_b))
            body.fur_plume(b_pt, m_pt, t_pt, 0.150, 0.118, "eev_cream", "eev_cream_hi", segs=6)

    # Cute warm-chestnut legs & 3-toed dark-pawed feet grounded cleanly at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.05),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.01), 0.080, 0.084, 0.082, "eev_brown", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.062, 0.036, "eev_brown", "eev_brown", pal_claw="eev_paw", claw_count=3)

    # BIG FLUFFY CREAM-TIPPED BUSHY FOX TAIL with zig-zag chestnut-to-cream transition!
    body.tag = "tail"
    t0 = (0.0, y_rump + 0.01, torso_z + 0.02)
    tail_ctrl = [
        t0,
        (0.0, 0.40, 0.37),
        (0.0, 0.59, 0.56),
        (0.0, 0.60, 0.77),
        (0.0, 0.48, 0.94),
        (0.0, 0.34, 1.03),
    ]
    tail_rads = [
        (0.092, 0.088),
        (0.205, 0.192),
        (0.265, 0.245),
        (0.228, 0.212),
        (0.135, 0.126),
        (0.036, 0.036),
    ]

    def _eev_tail_pal(k, i, center: Vector, pos: Vector) -> str:
        # Jagged zig-zag transition from warm chestnut base to lush cream-white tip
        zig = 1 if (i % 2 == 0) else 0
        if k >= 7 + zig:
            return "eev_cream_hi" if (pos - center).z > 0.03 else "eev_cream"
        if k >= 6:
            return "eev_cream_sh" if zig else "eev_brown_lt"
        return "eev_brown_dk" if (pos - center).z < -0.06 else "eev_brown"

    with L.mat_slot(body, "matte"):
        L.catmull_tube(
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
        # Lush sculpted bushy fox-tail fur plumes framing the cream tip & chestnut flanks
        body.fur_plume((0.0, 0.53, 0.74), (0.0, 0.53, 0.96), (0.0, 0.32, 1.12), 0.27, 0.21, "eev_cream", "eev_cream_hi", segs=7)
        for side in (1, -1):
            body.fur_plume((0.05 * side, 0.39, 0.37), (0.16 * side, 0.53, 0.54), (0.17 * side, 0.59, 0.72), 0.21, 0.17, "eev_brown", "eev_cream_sh", segs=7)
            body.fur_plume((0.06 * side, 0.52, 0.59), (0.17 * side, 0.60, 0.78), (0.15 * side, 0.46, 0.96), 0.21, 0.16, "eev_cream", "eev_cream_hi", segs=7)
        body.fur_plume((0.0, 0.43, 0.66), (0.0, 0.34, 0.86), (0.0, 0.22, 0.97), 0.19, 0.14, "eev_cream_hi", "eev_cream_hi", segs=7)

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
        ("Tail", "Body", t0, (0.0, 0.58, 0.70)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (body_r * 0.80, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.08, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"tail": _eev_tail_w})


def build_flareonjoe_v35(spec: dict):
    """Sumptuous high-detail Gen-1 Flareon: athletic vibrant flame-orange fox body,
    huge lush sculpted cloud-fluffy golden-cream mane ruff wrapping chest & shoulders,
    plush golden-cream forehead flame-tuft sweeping cleanly above Joe's brow, tall
    dark-hollowed orange fox ears seated deeply in skull, sturdy legs & dark-clawed paws,
    and a massive sumptuous multi-layered fluffy golden-cream plume tail arching proudly.
    """
    head_c = (0.0, -0.34, 0.56)
    head_r = (0.148, 0.142, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "fl_cream": "#f6da7c",
            "fl_cream_hi": "#fceba4",
            "fl_cream_sh": "#ddb64c",
            "fl_orange_lt": "#f2813a",
            "fl_dark": "#a63616",
            "fl_ear_in": "#36160e",
            "fl_claw": "#2c1c18",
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

    # Tall dark-hollowed orange fox ears seated deeply inside skull + sweeping forehead flame-tuft
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Sculpted multi-ring leaf-tapered fox ear deeply rooted in skull
            eb = Vector((0.068 * side, head_c[1] + 0.015, hz - 0.048))
            em1 = eb + Vector((0.042 * side, 0.018, 0.11))
            em2 = eb + Vector((0.095 * side, 0.036, 0.23))
            et = eb + Vector((0.148 * side, 0.062, 0.345))
            e_rings = []
            for p_e, w_e, t_e in (
                (eb, 0.088, 0.036),
                (em1, 0.128, 0.044),
                (em2, 0.110, 0.036),
                (eb.lerp(et, 0.85), 0.056, 0.022),
            ):
                e_rings.append(
                    [
                        p_e + Vector((w_e * 0.50 * side, 0.008, 0.0)),
                        p_e + Vector((w_e * 0.15 * side, 0.024, 0.0)),
                        p_e + Vector((-w_e * 0.50 * side, 0.008, 0.0)),
                        p_e + Vector((-w_e * 0.18 * side, -t_e * 0.35, 0.0)),
                        p_e + Vector((w_e * 0.18 * side, -t_e * 0.35, 0.0)),
                    ]
                )
            vr_ear = body.loft(e_rings, "main", cap_start="main")
            body.fan(vr_ear[-1], et, "main")
            # Dark-hollowed inner ear blade cleanly framed inside outer orange rim
            L.curved_blade(
                body,
                eb + Vector((0.006 * side, -0.014, 0.035)),
                em1.lerp(em2, 0.45) + Vector((0.006 * side, -0.018, 0.01)),
                eb.lerp(et, 0.82) + Vector((0.0 * side, -0.012, -0.01)),
                0.066,
                0.086,
                0.020,
                "fl_ear_in",
                "fl_ear_in",
                up_hint=Vector((0.0, 1.0, 0.25)),
            )

        # Plush golden-cream forehead flame-tuft sweeping cleanly above Joe's brow (zero face clipping!)
        tuft_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.66))
        body.sphere(tuft_root, 0.068, 0.072, 0.056, "fl_cream", segs=10, rings=5)
        body.fur_plume(
            tuft_root + Vector((0.0, -0.01, 0.0)),
            Vector((0.020, head_c[1] - 0.03, hz + 0.110)),
            Vector((0.072, head_c[1] + 0.06, hz + 0.215)),
            0.125,
            0.095,
            "fl_cream",
            "fl_cream_hi",
            segs=6,
        )
        body.fur_plume(
            tuft_root + Vector((-0.01, 0.0, 0.0)),
            Vector((-0.038, head_c[1] + 0.00, hz + 0.090)),
            Vector((-0.060, head_c[1] + 0.08, hz + 0.165)),
            0.105,
            0.080,
            "fl_cream",
            "fl_cream_hi",
            segs=6,
        )
        body.fur_plume(
            tuft_root + Vector((0.0, 0.02, -0.005)),
            Vector((0.012, head_c[1] + 0.09, hz + 0.080)),
            Vector((0.025, head_c[1] + 0.17, hz + 0.135)),
            0.105,
            0.080,
            "fl_cream_sh",
            "fl_cream",
            segs=6,
        )

    # Athletic vibrant flame-orange fox torso
    body.tag = "body"
    torso_z = 0.305
    body_r = 0.214
    y_chest, y_rump = -0.20, 0.24
    spine_ctrl = [
        (0.0, y_chest - 0.09, torso_z + 0.07),
        (0.0, y_chest, torso_z + 0.025),
        (0.0, -0.05, torso_z - 0.005),
        (0.0, 0.09, torso_z + 0.005),
        (0.0, y_rump - 0.03, torso_z + 0.02),
        (0.0, y_rump + 0.09, torso_z + 0.005),
    ]
    spine_rads = [
        (body_r * 0.62, body_r * 0.56),
        (body_r * 1.18, body_r * 0.98),
        (body_r * 1.00, body_r * 0.86),
        (body_r * 0.98, body_r * 0.84),
        (body_r * 1.16, body_r * 0.96),
        (body_r * 0.82, body_r * 0.68),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=2,
            pal_fn=lambda k, i: "fl_orange_lt" if (k <= 4 and i in (1, 2, 14, 15)) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.50)
        L.neck_bridge(body, neck_b, body_r * 0.68, body_r * 0.58, head_c, (1, 1, 1), "main", head_r=head_r)

        # HUGE lush sculpted cloud-fluffy golden-cream mane ruff wrapping chest & shoulders
        collar_c = Vector((0.0, -0.235, 0.430))
        # Soft pillowy multi-lobed cloud-fluff collar core wrapping neck, chest & shoulders
        n_ang = 24
        cloud_rings = []
        for rf, z_bias in (
            (0.45, 0.055),
            (0.80, 0.036),
            (1.00, -0.010),
            (0.84, -0.072),
            (0.48, -0.105),
        ):
            ring = []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                front_drop = max(0.0, -sa)
                back_lift = max(0.0, sa)
                lobe = 1.0 + 0.10 * (rf ** 1.1) * abs(math.cos(4.0 * (th + math.pi / 2)))
                rx_m = 0.230 * rf * lobe + 0.02 * rf * front_drop
                ry_m = 0.195 * rf * lobe + 0.02 * rf * front_drop
                pz = collar_c.z + z_bias - 0.100 * front_drop * rf + 0.045 * back_lift * rf
                ring.append(Vector((ca * rx_m, collar_c.y + sa * ry_m, pz)))
            cloud_rings.append(ring)
        body.loft(
            cloud_rings,
            lambda k, _i: "fl_cream_hi" if k == 1 else ("fl_cream_sh" if k >= 3 else "fl_cream"),
            closed=True,
        )

        # Plush cloud-puff shoulder, chest & nape lobes (soft organic cloud puffs, zero sharp saucer spikes!)
        puff_specs = [
            # Front chest pillowy bib (strictly L/R symmetric and well below Joe's chin)
            ((0.0, -0.355, 0.345), 0.145, 0.120, 0.115, "fl_cream_hi"),
            ((0.0, -0.340, 0.258), 0.120, 0.105, 0.105, "fl_cream"),
            ((0.0, -0.315, 0.195), 0.082, 0.075, 0.078, "fl_cream_sh"),
            ((0.125, -0.325, 0.365), 0.128, 0.112, 0.105, "fl_cream_hi"),
            ((-0.125, -0.325, 0.365), 0.128, 0.112, 0.105, "fl_cream_hi"),
            # Broad outer shoulder cloud billows
            ((0.235, -0.255, 0.390), 0.138, 0.132, 0.118, "fl_cream"),
            ((-0.235, -0.255, 0.390), 0.138, 0.132, 0.118, "fl_cream"),
            ((0.225, -0.145, 0.420), 0.128, 0.124, 0.112, "fl_cream"),
            ((-0.225, -0.145, 0.420), 0.128, 0.124, 0.112, "fl_cream"),
            ((0.160, -0.295, 0.295), 0.110, 0.105, 0.098, "fl_cream_sh"),
            ((-0.160, -0.295, 0.295), 0.110, 0.105, 0.098, "fl_cream_sh"),
            # Rear nape & upper back cloud billows
            ((0.120, -0.070, 0.455), 0.122, 0.115, 0.104, "fl_cream_hi"),
            ((-0.120, -0.070, 0.455), 0.122, 0.115, 0.104, "fl_cream_hi"),
            ((0.0, -0.060, 0.470), 0.135, 0.115, 0.106, "fl_cream"),
        ]
        for pc, prx, pry, prz, ppal in puff_specs:
            body.sphere(pc, prx, pry, prz, ppal, segs=10, rings=6)

        # Soft sweeping outward-draping fur tufts hugging the cloud collar contour
        for i in range(8):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 8
            ca, sa = math.cos(ang), math.sin(ang)
            front_b = max(0.0, -sa)
            back_b = max(0.0, sa)
            b_pt = Vector((ca * 0.17, collar_c.y + sa * 0.15, collar_c.z - 0.04 * front_b + 0.02 * back_b))
            m_pt = Vector((ca * (0.29 + 0.03 * front_b), collar_c.y + sa * 0.25, collar_c.z - 0.08 * front_b + 0.03 * back_b))
            t_pt = Vector((ca * (0.33 + 0.02 * front_b), collar_c.y + sa * 0.28 + 0.02, collar_c.z - 0.13 * front_b + 0.05 * back_b))
            body.fur_plume(b_pt, m_pt, t_pt, 0.155, 0.120, "fl_cream", "fl_cream_hi", segs=6)

    # Sturdy orange legs & dark-clawed paws grounded cleanly at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.05),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.01), 0.082, 0.088, 0.086, "main", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.064, 0.036, "main", "main", pal_claw="fl_claw", claw_count=3)
        body.tag = tag
        L.curved_blade(
            body,
            (lx * side * 0.94, ly, 0.14),
            (lx * side * 0.99, ly + 0.065, 0.165),
            (lx * side * 1.04, ly + 0.13, 0.21),
            0.044,
            0.048,
            0.020,
            "fl_orange_lt",
            "fl_dark",
            up_hint=Vector((0, 0, 1)),
        )

    # MASSIVE sumptuous multi-layered fluffy golden-cream plume tail arching proudly behind!
    body.tag = "tail"
    t0 = (0.0, y_rump + 0.01, torso_z + 0.02)
    tail_ctrl = [
        t0,
        (0.0, 0.41, 0.37),
        (0.0, 0.61, 0.56),
        (0.0, 0.64, 0.79),
        (0.0, 0.50, 0.97),
        (0.0, 0.36, 1.06),
    ]
    tail_rads = [
        (0.095, 0.092),
        (0.220, 0.205),
        (0.285, 0.265),
        (0.240, 0.225),
        (0.140, 0.130),
        (0.038, 0.038),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            tail_ctrl,
            tail_rads,
            segs=14,
            samples=3,
            pal_pos_fn=lambda _k, _i, center, pos: "fl_cream_hi" if (pos - center).z > 0.03 else ("fl_cream_sh" if (pos - center).z < -0.05 else "fl_cream"),
            cap_start="main",
            cap_end="fl_cream_hi",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        # Sumptuous sweeping flame-plume billows flowing smoothly along the tail arch (zero protruding bubbles!)
        body.fur_plume((0.0, 0.55, 0.78), (0.0, 0.55, 0.99), (0.0, 0.33, 1.15), 0.28, 0.22, "fl_cream", "fl_cream_hi", segs=7)
        for side in (1, -1):
            body.fur_plume((0.05 * side, 0.40, 0.38), (0.17 * side, 0.55, 0.55), (0.19 * side, 0.61, 0.74), 0.23, 0.18, "fl_cream_sh", "fl_cream", segs=7)
            body.fur_plume((0.06 * side, 0.54, 0.60), (0.18 * side, 0.62, 0.80), (0.16 * side, 0.48, 0.99), 0.22, 0.17, "fl_cream", "fl_cream_hi", segs=7)
        body.fur_plume((0.0, 0.45, 0.68), (0.0, 0.36, 0.88), (0.0, 0.23, 0.99), 0.20, 0.15, "fl_cream_hi", "fl_cream_hi", segs=7)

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
        ("Tail", "Body", t0, (0.0, 0.60, 0.72)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (body_r * 0.80, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.08, 0.02)),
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


def build_omanytejoe_v35(spec: dict):
    """Crisp jewel-faceted Gen-1 Omanyte matching v31 Omastarjoe aesthetic (without spikes):
    sculpted smooth-spired cream-tan coiled ammonite nautilus shell with crisp warm-brown
    spiral banding & flush side coiled-whorl relief, deep recessed dark shell aperture
    framing an adorable hooded sky-blue body cleanly wearing Joe's face, and 8 dynamic
    waving sky-blue tentacles flowing smoothly out from beneath the shell.
    """
    head_c = (0.0, -0.24, 0.27)
    head_r = (0.156, 0.144, 0.126)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "oma_cream": "#ebe0c4",
            "oma_cream_lt": "#f5eed9",
            "oma_ridge": "#98764a",
            "oma_aperture": "#221b17",
            "oma_sky_dk": "#368ec4",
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

    # Sculpted jewel-faceted coiled cream-tan ammonite nautilus shell (NO spikes)
    body.tag = "body"
    c = Vector((0.0, 0.12, 0.56))
    radius = 0.37
    n_ctrl = 14
    ctrl = []
    rads = []
    for i in range(n_ctrl):
        t = i / (n_ctrl - 1)
        ang = -5.95 + t * 9.35  # 1.5 turns ending in a clean forward hood over Joe's head
        rad_spiral = radius * (0.08 + 0.72 * (t ** 1.05))
        tube_r = radius * (0.12 + 0.48 * (t ** 0.92))
        pt = c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral))
        pt.z = max(pt.z, tube_r * 0.92 + 0.18)
        ctrl.append(pt)
        rads.append((tube_r * 1.12, tube_r * 1.54))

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
            lambda k, _i: "oma_ridge" if (k >= 5 and k % 3 == 0) else "oma_cream",
            closed=True,
            cap_start="oma_ridge",
            cap_end="oma_cream",
        )

        # Lateral rounded whorl cheeks & flush spiral umbilicus relief coil on both flanks
        for side in (1, -1):
            body.sphere(
                (c.x + radius * 0.42 * side, c.y + radius * 0.02, c.z - radius * 0.03),
                radius * 0.34,
                radius * 0.60,
                radius * 0.58,
                "oma_cream",
                segs=14,
                rings=7,
            )
            body.sphere(
                (c.x + radius * 0.62 * side, c.y + radius * 0.02, c.z - radius * 0.02),
                radius * 0.14,
                radius * 0.16,
                radius * 0.16,
                "oma_ridge",
                segs=10,
                rings=5,
            )
            w_ctrl = []
            w_rads = []
            for j in range(15):
                u = j / 14.0
                a_w = 0.25 + u * 8.6
                rw = radius * (0.08 + 0.44 * u)
                w_ctrl.append(c + Vector((radius * (0.58 + 0.07 * u) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                tr_w = radius * (0.042 + 0.036 * u)
                w_rads.append((tr_w, tr_w))
            L.catmull_tube(
                body,
                w_ctrl,
                w_rads,
                segs=6,
                samples=2,
                pal_fn="oma_ridge",
                cap_start="oma_ridge",
                cap_end="oma_ridge",
                up_hint=Vector((side, 0, 0)),
            )

        # Arched front aperture hood rim & deep dark recessed shell interior framing Joe's head
        lip_p = pts_s[-1]
        rx_l, rz_l = rv_s[-1].y * 0.95, rv_s[-1].x * 0.95
        lip_pts = [
            (lip_p.x - rx_l * 0.92, lip_p.y + 0.05, lip_p.z - rz_l * 0.10),
            (lip_p.x - rx_l * 0.82, lip_p.y - 0.02, lip_p.z + rz_l * 0.48),
            (lip_p.x, lip_p.y - 0.05, lip_p.z + rz_l * 0.92),
            (lip_p.x + rx_l * 0.82, lip_p.y - 0.02, lip_p.z + rz_l * 0.48),
            (lip_p.x + rx_l * 0.92, lip_p.y + 0.05, lip_p.z - rz_l * 0.10),
        ]
        L.catmull_tube(
            body,
            lip_pts,
            [(0.028, 0.028)] * 5,
            segs=8,
            samples=2,
            pal_fn="oma_ridge",
            cap_start="oma_ridge",
            cap_end="oma_ridge",
        )
        body.sphere(
            (0.0, lip_p.y + 0.075, lip_p.z - 0.03),
            rv_s[-1].y * 0.72,
            0.095,
            rv_s[-1].x * 0.72,
            "oma_aperture",
            segs=14,
            rings=6,
        )

        # Adorable hooded sky-blue body cleanly wearing Joe's face (zero clipping!)
        body.sphere((0.0, -0.10, 0.25), 0.225, 0.205, 0.175, "main", segs=14, rings=7)
        body.sphere((0.0, -0.04, 0.19), 0.205, 0.200, 0.130, "main", segs=12, rings=6)
        body.sphere((0.0, -0.08, 0.35), 0.215, 0.168, 0.170, "oma_sky_dk", segs=12, rings=6)

        # 8 dynamic waving sky-blue tentacles flowing smoothly out from beneath the shell
        tent_specs = [
            ("arm_l", [(0.11, -0.18, 0.24), (0.29, -0.27, 0.22), (0.40, -0.22, 0.35), (0.44, -0.16, 0.42)], 0.056),
            ("arm_r", [(-0.11, -0.18, 0.24), (-0.29, -0.27, 0.22), (-0.40, -0.22, 0.35), (-0.44, -0.16, 0.42)], 0.056),
            ("arm_l", [(0.09, -0.16, 0.17), (0.21, -0.34, 0.055), (0.29, -0.43, 0.105)], 0.054),
            ("arm_r", [(-0.09, -0.16, 0.17), (-0.21, -0.34, 0.055), (-0.29, -0.43, 0.105)], 0.054),
            ("leg_l", [(0.09, -0.06, 0.18), (0.34, -0.10, 0.050), (0.48, -0.14, 0.125)], 0.052),
            ("leg_r", [(-0.09, -0.06, 0.18), (-0.34, -0.10, 0.050), (-0.48, -0.14, 0.125)], 0.052),
            ("leg_l", [(0.08, 0.04, 0.18), (0.27, 0.19, 0.048), (0.39, 0.28, 0.095)], 0.050),
            ("leg_r", [(-0.08, 0.04, 0.18), (-0.27, 0.19, 0.048), (-0.39, 0.28, 0.095)], 0.050),
        ]
        for t_tag, t_pts, r0 in tent_specs:
            body.tag = t_tag
            if len(t_pts) == 4:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.78, r0 * 0.72), (r0 * 0.48, r0 * 0.44), (r0 * 0.22, r0 * 0.20)]
            else:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.70, r0 * 0.66), (r0 * 0.24, r0 * 0.22)]
            L.catmull_tube(
                body,
                t_pts,
                t_rads,
                segs=10,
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
        ("Arm.L", "Body", (0.16, -0.14, 0.20), (0.40, -0.24, 0.34)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.20), (-0.40, -0.24, 0.34)),
        ("Leg.L", "Body", (0.11, -0.04, 0.17), (0.24, -0.16, 0.04)),
        ("Leg.R", "Body", (-0.11, -0.04, 0.17), (-0.24, -0.16, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_ammonite_ob(spec: dict):
    """Omanyte (untouched) and Omastar (faceted spiked ammonite shell, hooded sky-blue face, ivory beak-fangs, 8 tentacles)."""
    is_omastar = spec["id"] == "omastarjoe"
    if not is_omastar:
        head_c = (0.0, -0.24, 0.26)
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
        sh_c = (0.0, 0.13, 0.56)
        _build_plump_ammonite_shell(
            body,
            sh_c,
            radius=0.37,
            pal_shell="hi",
            pal_ridge="ridge",
            pal_aperture="aperture",
            is_omastar=False,
            pal_spike="horn",
        )

        body.sphere((0.0, -0.10, 0.24), 0.23, 0.20, 0.17, "main", segs=14, rings=7)

        tent_specs = [
            ("arm_l", (0.14, -0.21, 0.23), (0.29, -0.27, 0.22), (0.37, -0.22, 0.34), 0.050),
            ("arm_r", (-0.14, -0.21, 0.23), (-0.29, -0.27, 0.22), (-0.37, -0.22, 0.34), 0.050),
            ("arm_l", (0.15, -0.17, 0.16), (0.32, -0.27, 0.044), (0.44, -0.33, 0.11), 0.048),
            ("arm_l", (0.17, -0.04, 0.15), (0.36, -0.06, 0.042), (0.46, -0.10, 0.10), 0.046),
            ("arm_r", (-0.15, -0.17, 0.16), (-0.32, -0.27, 0.044), (-0.44, -0.33, 0.11), 0.048),
            ("arm_r", (-0.17, -0.04, 0.15), (-0.36, -0.06, 0.042), (-0.46, -0.10, 0.10), 0.046),
            ("leg_l", (0.09, -0.14, 0.15), (0.15, -0.31, 0.040), (0.19, -0.41, 0.065), 0.048),
            ("leg_l", (0.11, 0.04, 0.16), (0.28, 0.18, 0.040), (0.38, 0.26, 0.065), 0.046),
            ("leg_r", (-0.09, -0.14, 0.15), (-0.15, -0.31, 0.040), (-0.19, -0.41, 0.065), 0.048),
            ("leg_r", (-0.11, 0.04, 0.16), (-0.28, 0.18, 0.040), (-0.38, 0.26, 0.065), 0.046),
        ]
        for t_tag, p0, p1, p2, r0 in tent_specs:
            body.tag = t_tag
            p1_g = (p1[0], p1[1], max(p1[2], r0 * 0.72))
            L.catmull_tube(
                body,
                [p0, p1_g, p2],
                [(r0, r0 * 0.92), (r0 * 0.72, r0 * 0.68), (r0 * 0.26, r0 * 0.26)],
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
        return L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)

    # Upgraded Omastarjoe (#139)
    head_c = (0.0, -0.21, 0.33)
    head_r = (0.175, 0.160, 0.145)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "oma_shell": "#ebe0c6",
            "oma_shell_hi": "#f6efdc",
            "oma_ridge": "#9a784c",
            "oma_aperture": "#1d1714",
            "oma_bone": "#f7f1de",
            "oma_bone_dk": "#d8ccb0",
            "oma_sky_dk": "#368ec4",
            "oma_sky_hi": "#70c6f4",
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

    def _build_omastar_shell_v38() -> None:
        """Wide, plump, ribbed coiled ammonite shell snugly hooding Omastar's head with curved bone spikes."""
        c = Vector((0.0, 0.16, 0.39))
        radius = 0.34
        n_ctrl = 18
        ctrl = []
        rads = []
        # 1.65-turn ammonite coil wrapping snugly behind and right down over Joe's sky-blue head
        for i in range(n_ctrl):
            t = i / (n_ctrl - 1)
            ang = -6.20 + t * 9.42  # ends at ~3.22 rad (184 deg -> forward hood resting snugly over skull)
            rad_spiral = radius * (0.08 + 0.72 * (t ** 1.05))
            tube_r = radius * (0.14 + 0.42 * (t ** 0.88))
            pt = c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral))
            pt.z = max(pt.z, tube_r * 0.78 + 0.16)
            ctrl.append(pt)
            # In ortho_frame(tan, up_hint=(1,0,0)): u is YZ-radial (r.x), v is X-lateral width (r.y)!
            rads.append((tube_r * 0.96, tube_r * 1.62))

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
                # Sculpted ammonite rib corrugation along outer half of spiral
                rib = 1.0 + (0.060 * max(0.0, math.sin(i * 1.35)) if i >= 8 else 0.0)
                rings.append(core.axis_ring(p, u, v, max(1e-4, r.x * rib), max(1e-4, r.y * rib), 18))

            def _shell_pal(k: int, _i: int) -> str:
                if k >= 8 and k % 4 == 0:
                    return "oma_ridge"
                if k >= 10 and k % 4 == 2:
                    return "oma_shell_hi"
                return "oma_shell"

            body.loft(rings, _shell_pal, closed=True, cap_start="oma_ridge", cap_end="oma_aperture")

            # Plump lateral whorl cheeks & raised coiled umbilicus spiral ribs seated cleanly on wide flanks
            for side in (1, -1):
                body.sphere(
                    (c.x + radius * 0.50 * side, c.y + radius * 0.02, c.z - radius * 0.02),
                    radius * 0.38,
                    radius * 0.60,
                    radius * 0.56,
                    "oma_shell",
                    segs=14,
                    rings=7,
                )
                body.sphere(
                    (c.x + radius * 0.80 * side, c.y + radius * 0.02, c.z - radius * 0.02),
                    radius * 0.14,
                    radius * 0.16,
                    radius * 0.15,
                    "oma_ridge",
                    segs=10,
                    rings=5,
                )
                w_ctrl = []
                w_rads = []
                for j in range(15):
                    u_f = j / 14.0
                    a_w = 0.25 + u_f * 8.8
                    rw = radius * (0.08 + 0.48 * u_f)
                    w_ctrl.append(c + Vector((radius * (0.76 + 0.12 * u_f) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                    tr_w = radius * (0.036 + 0.036 * u_f)
                    w_rads.append((tr_w, tr_w))
                L.catmull_tube(
                    body,
                    w_ctrl,
                    w_rads,
                    segs=7,
                    samples=2,
                    pal_fn="oma_ridge",
                    cap_start="oma_ridge",
                    cap_end="oma_ridge",
                    up_hint=Vector((side, 0, 0)),
                )

            # Snug arched front aperture brow rim wrapping broadly right over Joe's sky-blue skull
            lip_p = pts_s[-1]
            rx_l, rz_l = rv_s[-1].y * 0.94, rv_s[-1].x * 0.92
            lip_pts = [
                (lip_p.x - rx_l * 0.90, lip_p.y + 0.05, lip_p.z - rz_l * 0.26),
                (lip_p.x - rx_l * 0.72, lip_p.y - 0.04, lip_p.z + rz_l * 0.42),
                (lip_p.x, lip_p.y - 0.08, lip_p.z + rz_l * 0.84),
                (lip_p.x + rx_l * 0.72, lip_p.y - 0.04, lip_p.z + rz_l * 0.42),
                (lip_p.x + rx_l * 0.90, lip_p.y + 0.05, lip_p.z - rz_l * 0.26),
            ]
            L.catmull_tube(
                body,
                lip_pts,
                [(0.030, 0.030)] * 5,
                segs=8,
                samples=2,
                pal_fn="oma_ridge",
                cap_start="oma_ridge",
                cap_end="oma_ridge",
            )
            # Central shell brow peak dipping subtly over Joe's forehead + tight dark aperture tucked inside hood
            body.cone(
                (0.0, lip_p.y - 0.07, lip_p.z + rz_l * 0.74),
                (0.0, lip_p.y - 0.14, lip_p.z + rz_l * 0.54),
                0.048,
                "oma_shell_hi",
                segs=6,
                r_tip=0.008,
            )
            body.sphere(
                (0.0, lip_p.y + 0.10, lip_p.z - 0.06),
                rx_l * 0.78,
                0.13,
                rz_l * 0.80,
                "oma_aperture",
                segs=14,
                rings=6,
            )

        # Bold sculpted CURVED bone-white defensive spikes along the outer spiral crest & flanks
        with L.mat_slot(body, "gloss"):
            spike_fracs = (0.34, 0.52, 0.70, 0.87)
            for k, frac in enumerate(spike_fracs):
                idx = min(m - 1, int(frac * (m - 1)))
                p = pts_s[idx]
                dir_out = (p - c)
                if dir_out.length < 1e-5:
                    continue
                dir_out.normalize()
                if p.z < c.z - radius * 0.18:
                    continue
                ra_yz, rb_x = rv_s[idx].x, rv_s[idx].y
                b_c = p + dir_out * (ra_yz * 0.42)
                m_c = p + dir_out * (ra_yz * 0.96 + radius * 0.24) + Vector((0.0, 0.04, 0.06))
                t_c = p + dir_out * (ra_yz * 1.05 + radius * 0.54) + Vector((0.0, 0.10, 0.10))
                L.catmull_tube(
                    body,
                    [b_c, m_c, t_c],
                    [(radius * 0.175, radius * 0.195), (radius * 0.095, radius * 0.105), (0.004, 0.004)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda kk, _i: "oma_bone_dk" if kk == 0 else "oma_bone",
                    cap_start="oma_bone_dk",
                    cap_end="oma_bone",
                )
                if k in (1, 2, 3):
                    for side in (1, -1):
                        d_lat = (dir_out + Vector((0.92 * side, 0.06, 0.22))).normalized()
                        b_l = p + d_lat * (rb_x * 0.36)
                        m_l = p + d_lat * (rb_x * 0.78 + radius * 0.20) + Vector((0.03 * side, 0.04, 0.04))
                        t_l = p + d_lat * (rb_x * 0.86 + radius * 0.46) + Vector((0.05 * side, 0.09, 0.08))
                        L.catmull_tube(
                            body,
                            [b_l, m_l, t_l],
                            [(radius * 0.148, radius * 0.162), (radius * 0.080, radius * 0.088), (0.004, 0.004)],
                            segs=8,
                            samples=2,
                            pal_fn=lambda kk, _i: "oma_bone_dk" if kk == 0 else "oma_bone",
                            cap_start="oma_bone_dk",
                            cap_end="oma_bone",
                        )

    body.tag = "body"
    _build_omastar_shell_v38()

    # Sky-blue hooded mantle emerging solidly from the front shell aperture
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.10, 0.27), 0.248, 0.218, 0.185, "main", segs=16, rings=8)
        body.sphere((0.0, -0.05, 0.19), 0.215, 0.205, 0.130, "oma_sky_dk", segs=14, rings=6)
        body.sphere((0.0, -0.08, 0.36), 0.225, 0.175, 0.155, "oma_sky_dk", segs=14, rings=6)

    # Sculpted sky-blue lower jaw collar & fierce beaked ivory mouth-fangs below Joe's chin (zero clipping!)
    body.tag = "head"
    jaw_z = head_c[2] - head_r[2] * 0.86
    jaw_y = head_c[1] - 0.048
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, jaw_y, jaw_z - 0.015), 0.106, 0.078, 0.038, "oma_sky_dk", segs=12, rings=5)
        body.sphere((0.0, jaw_y - 0.016, jaw_z + 0.003), 0.082, 0.056, 0.022, "oma_aperture", segs=10, rings=4)
    with L.mat_slot(body, "gloss"):
        # Beaked central curved tusk-fangs + outer serrated ivory mouth-fangs
        for fx, fy, fz, tip_z, rad in (
            (0.018, jaw_y - 0.052, jaw_z - 0.002, 0.040, 0.017),
            (-0.018, jaw_y - 0.052, jaw_z - 0.002, 0.040, 0.017),
            (0.050, jaw_y - 0.038, jaw_z + 0.000, 0.034, 0.016),
            (-0.050, jaw_y - 0.038, jaw_z + 0.000, 0.034, 0.016),
            (0.076, jaw_y - 0.016, jaw_z + 0.004, 0.024, 0.013),
            (-0.076, jaw_y - 0.016, jaw_z + 0.004, 0.024, 0.013),
        ):
            body.cone((fx, fy, fz), (fx * 0.86, fy - 0.018, fz + tip_z), rad, "oma_bone", segs=6, r_tip=0.003)

    # 10 lively curling faceted sky-blue tentacles radiating dynamically beneath the mantle
    tent_specs = [
        ("arm_l", [(0.15, -0.20, 0.25), (0.32, -0.29, 0.22), (0.45, -0.25, 0.34), (0.48, -0.18, 0.44)], 0.064),
        ("arm_r", [(-0.15, -0.20, 0.25), (-0.32, -0.29, 0.22), (-0.45, -0.25, 0.34), (-0.48, -0.18, 0.44)], 0.064),
        ("arm_l", [(0.17, -0.12, 0.20), (0.37, -0.16, 0.09), (0.53, -0.18, 0.16), (0.58, -0.14, 0.26)], 0.060),
        ("arm_r", [(-0.17, -0.12, 0.20), (-0.37, -0.16, 0.09), (-0.53, -0.18, 0.16), (-0.58, -0.14, 0.26)], 0.060),
        ("leg_l", [(0.10, -0.16, 0.17), (0.18, -0.35, 0.052), (0.24, -0.48, 0.085), (0.26, -0.52, 0.145)], 0.058),
        ("leg_r", [(-0.10, -0.16, 0.17), (-0.18, -0.35, 0.052), (-0.24, -0.48, 0.085), (-0.26, -0.52, 0.145)], 0.058),
        ("leg_l", [(0.13, -0.02, 0.17), (0.31, -0.02, 0.048), (0.45, -0.03, 0.082), (0.50, 0.02, 0.14)], 0.055),
        ("leg_r", [(-0.13, -0.02, 0.17), (-0.31, -0.02, 0.048), (-0.45, -0.03, 0.082), (-0.50, 0.02, 0.14)], 0.055),
        ("leg_l", [(0.11, 0.07, 0.17), (0.27, 0.22, 0.050), (0.38, 0.31, 0.095)], 0.052),
        ("leg_r", [(-0.11, 0.07, 0.17), (-0.27, 0.22, 0.050), (-0.38, 0.31, 0.095)], 0.052),
    ]
    with L.mat_slot(body, "matte"):
        for t_tag, t_pts, r0 in tent_specs:
            body.tag = t_tag
            if len(t_pts) == 4:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.78, r0 * 0.74), (r0 * 0.48, r0 * 0.45), (r0 * 0.20, r0 * 0.20)]
            else:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.68, r0 * 0.64), (r0 * 0.22, r0 * 0.20)]
            L.catmull_tube(
                body,
                t_pts,
                t_rads,
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "oma_sky_hi" if k >= 7 else ("oma_sky_dk" if k == 0 else "main"),
                cap_start="oma_sky_dk",
                cap_end="oma_sky_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.06, 0.52)),
        ("Head", "Body", (0.0, -0.14, 0.28), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.42), (0.0, 0.46, 0.52)),
        ("Arm.L", "Body", (0.16, -0.14, 0.22), (0.45, -0.24, 0.34)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.22), (-0.45, -0.24, 0.34)),
        ("Leg.L", "Body", (0.11, -0.04, 0.17), (0.24, -0.18, 0.05)),
        ("Leg.R", "Body", (-0.11, -0.04, 0.17), (-0.24, -0.18, 0.05)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 13. KABUTO (#140) — Richly faceted domed horseshoe-crab carapace + 4 tucked crab legs
# --------------------------------------------------------------------------------------
def build_kabutojoe_ob(spec: dict):
    """Sleek, glossy domed bronze-brown horseshoe-crab carapace matching Gen-1 Kabuto:
    watertight arched shell with beveled amber carapace rim, segmented dome facets,
    integrated dorsal keel & subtle pale eye-spots, jet-black underside cavity framing
    Joe's face cleanly (zero clipping, zero gaps), and 4 articulated amber sickle crab legs.
    """
    flush_c = (0.0, -0.230, 0.208)
    flush_r = (0.172, 0.138, 0.112)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "carapace_mid": "#9e6430",
            "carapace_hi": "#bf8246",
            "carapace_dk": "#683c18",
            "rim_amber": "#c79246",
            "rim_dk": "#2a170a",
            "shell_cavity": "#0d0f16",
            "ocelli_pale": "#ebdcae",
            "ocelli_ring": "#5c3618",
            "sickle_mid": "#ecb844",
            "sickle_hi": "#f8d46c",
            "sickle_dk": "#ad7c1e",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.86, 0.84),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.012,
    )

    body.tag = "body"
    R, RYF, RYB, CY = 0.47, 0.43, 0.49, 0.04
    rim_z, top_z = 0.130, 0.485
    z_bay = 0.340
    segs = 24

    def _rim_z(th: float) -> float:
        fa = max(0.0, (-math.sin(th) - 0.22) / 0.78)
        return rim_z + (z_bay - rim_z) * (fa ** 1.25)

    def _dome_pt(th: float, s: float, r_mult: float = 1.0, z_bias: float = 0.0) -> Vector:
        ca, sa = math.cos(th), math.sin(th)
        ry = RYF if sa < 0.0 else RYB
        rs = math.cos(s * math.pi * 0.5) * r_mult
        x = R * ca * rs
        y = CY + ry * sa * rs - 0.012 * s
        zr = _rim_z(th) + 0.028
        # Integrated dorsal keel ridge along X=0 + subtle horseshoe-crab armor flare
        keel = 0.016 * math.exp(-((x / 0.065) ** 2)) * (1.0 - 0.65 * s)
        # Subtle transverse carapace segment step around mid-dome
        seg_flare = 0.008 * math.exp(-(((s - 0.46) / 0.10) ** 2))
        z = zr + (top_z - zr) * (math.sin(s * math.pi * 0.5) ** 0.90) + keel + seg_flare + z_bias
        return Vector((x, y, z))

    def _kab_ring_fn(s: float, r_mult: float = 1.0, z_bias: float = 0.0):
        return [_dome_pt(-math.pi / 2 + 2.0 * math.pi * i / segs, s, r_mult, z_bias) for i in range(segs)]

    # Watertight closed manifold carapace: deep dark inner rim -> beveled amber rim -> bronze dome -> crown
    carapace_rings = [
        _kab_ring_fn(0.28, r_mult=0.78, z_bias=-0.028),  # inner black cavity upper wall
        _kab_ring_fn(0.02, r_mult=0.92, z_bias=-0.022),  # inner rim underside
        _kab_ring_fn(0.00, r_mult=1.04, z_bias=-0.010),  # beveled amber rim outer lip
        _kab_ring_fn(0.02, r_mult=1.04, z_bias=0.006),   # beveled amber rim top edge
        _kab_ring_fn(0.06, r_mult=1.00, z_bias=0.010),   # lower bronze skirt
        _kab_ring_fn(0.18, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.32, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.46, r_mult=1.01, z_bias=0.005),   # subtle segmented carapace step
        _kab_ring_fn(0.60, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.74, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.86, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.95, r_mult=1.00, z_bias=0.0),
    ]

    def _kab_pal(k: int, i: int) -> str:
        if k <= 1:
            return "shell_cavity"
        if k == 2:
            return "rim_amber"
        if k == 3:
            return "rim_dk"
        if k == 6:
            return "carapace_dk"
        if k >= 9:
            return "carapace_hi"
        if i in (0, 12):
            return "carapace_dk" if k in (4, 5) else "carapace_mid"
        return "carapace_mid"

    with L.mat_slot(body, "gloss"):
        body.loft(
            carapace_rings,
            _kab_pal,
            closed=True,
            cap_start="shell_cavity",
            cap_end="carapace_hi",
        )
        # Subtle flush pale dorsal eye-spots seated cleanly into the upper-front carapace slope
        for side in (1, -1):
            p_c = _dome_pt(-math.pi / 2 + 0.44 * side, 0.54, r_mult=1.0, z_bias=0.003)
            p_u = (_dome_pt(-math.pi / 2 + 0.49 * side, 0.54) - _dome_pt(-math.pi / 2 + 0.39 * side, 0.54)).normalized()
            p_v = (_dome_pt(-math.pi / 2 + 0.44 * side, 0.59) - _dome_pt(-math.pi / 2 + 0.44 * side, 0.49)).normalized()
            n_surf = p_u.cross(p_v).normalized()
            if n_surf.z < 0:
                n_surf = -n_surf
            eye_pts = [
                p_c + p_u * (0.030 * math.cos(a)) + p_v * (0.021 * math.sin(a)) + n_surf * 0.001
                for a in (0.0, 0.785, 1.571, 2.356, 3.142, 3.927, 4.712, 5.498)
            ]
            body.bevel_plate(eye_pts, -n_surf * 0.014, "ocelli_pale", "ocelli_ring", "ocelli_ring", bevel=0.28)

    # Deep jet-black matte inner hood vault + shadowed underside cavity cleanly framing Joe's face
    with L.mat_slot(body, "matte"):
        body.tag = "body"
        body.sphere((0.0, CY - 0.01, rim_z + 0.035), R * 0.80, RYF * 0.78, 0.110, "shell_cavity", segs=14, rings=7)
        inner_hood = [
            _kab_ring_fn(0.02, r_mult=0.90, z_bias=-0.020),
            _kab_ring_fn(0.20, r_mult=0.86, z_bias=-0.022),
            _kab_ring_fn(0.45, r_mult=0.80, z_bias=-0.024),
            _kab_ring_fn(0.75, r_mult=0.70, z_bias=-0.026),
        ]
        body.loft(inner_hood, lambda _k, _i: "shell_cavity", closed=True, cap_start="shell_cavity", cap_end="shell_cavity")
        body.tag = "head"
        body.sphere(
            (flush_c[0], flush_c[1] + 0.024, flush_c[2] + 0.004),
            flush_r[0] * 1.04,
            flush_r[1] * 1.04,
            flush_r[2] * 1.04,
            "shell_cavity",
            segs=14,
            rings=8,
        )
        body.tag = "body"

    # 4 crisp articulated amber-yellow sickle crab legs planted cleanly beneath the shell at Z=0
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Front sickle crab leg pair
            body.tag = "arm_l" if side == 1 else "arm_r"
            body.limb(
                [
                    ((0.145 * side, -0.115, 0.138), 0.040, 0.036),
                    ((0.265 * side, -0.205, 0.112), 0.036, 0.032),
                    ((0.355 * side, -0.255, 0.068), 0.028, 0.024),
                    ((0.325 * side, -0.295, 0.022), 0.018, 0.016),
                    ((0.255 * side, -0.325, 0.006), 0.006, 0.006),
                ],
                lambda k, i: "sickle_dk" if (k >= 3 or i in (3, 4)) else ("sickle_hi" if i in (0, 1) else "sickle_mid"),
                segs=6,
                cap_start="sickle_dk",
                cap_end="sickle_dk",
                smooth_path=False,
            )
            # Rear sickle crab leg pair (outer & rear)
            body.tag = "leg_l" if side == 1 else "leg_r"
            for ly, mx, tx, ty_off in (
                (0.055, 0.365, 0.405, -0.020),
                (0.225, 0.325, 0.355, 0.035),
            ):
                body.limb(
                    [
                        ((0.165 * side, ly, 0.135), 0.038, 0.034),
                        ((mx * side, ly + ty_off * 0.4, 0.095), 0.032, 0.028),
                        ((tx * side, ly + ty_off, 0.038), 0.020, 0.018),
                        (((tx - 0.045) * side, ly + ty_off * 1.4, 0.008), 0.007, 0.007),
                    ],
                    lambda k, i: "sickle_dk" if (k >= 2 or i in (3, 4)) else ("sickle_hi" if i in (0, 1) else "sickle_mid"),
                    segs=6,
                    cap_start="sickle_dk",
                    cap_end="sickle_dk",
                    smooth_path=False,
                )

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, -0.08, 0.32)),
        ("Head", "Body", (0.0, -0.16, 0.18), (0.0, -0.23, 0.32)),
        ("Tail", "Body", (0.0, 0.24, 0.14), (0.0, 0.42, 0.12)),
        ("Arm.L", "Body", (0.16, -0.14, 0.12), (0.34, -0.25, 0.02)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.12), (-0.34, -0.25, 0.02)),
        ("Leg.L", "Body", (0.18, 0.12, 0.12), (0.36, 0.12, 0.02)),
        ("Leg.R", "Body", (-0.18, 0.12, 0.12), (-0.36, 0.12, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 14. KABUTOPS (#141) — Broad horseshoe-crab helmet + HUGE curved ivory scythes
# --------------------------------------------------------------------------------------
def build_kabutopsjoe_ob(spec: dict):
    """Razor-sharp, predatory, fossil-armored Gen-1 Kabutops:
    sleek sculpted curved trilobite dome-blade head crest sweeping cleanly backward over Joe's face,
    segmented chitinous brown armored torso with flush dark-slate carapace chest segments,
    HUGE gleaming ivory-white curved dual praying-mantis scythe blades on muscular articulated arms,
    sleek raptor hind legs with clawed feet, and a sharp tapered armored tail.
    """
    head_c = (0.0, -0.15, 0.86)
    head_r = (0.166, 0.152, 0.122)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "kab_brown": "#a06938",
            "kab_brown_hi": "#bf844c",
            "kab_dk": "#4b2e19",
            "kab_slate": "#2e2724",
            "kab_slate_lt": "#4c423d",
            "kab_plate": "#dcc59c",
            "kab_ivory": "#f6f2e2",
            "kab_ivory_sh": "#d6ccb2",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="kab_brown",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _mantis_scythe(wr: Vector, side: int):
        """Sculpt a huge gleaming curved praying-mantis scythe with faceted dorsal spine & razor edge."""
        # Sweeping crescent path from wrist forward, arcing high-outward then slashing down-inward
        ctrl_s = [
            wr + Vector((0.0, 0.02, 0.02)),
            wr + Vector((0.08 * side, -0.18, 0.06)),
            wr + Vector((0.12 * side, -0.40, -0.04)),
            wr + Vector((0.06 * side, -0.56, -0.26)),
            wr + Vector((-0.05 * side, -0.58, -0.54)),
        ]
        pts = core.catmull(ctrl_s, samples=2)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            # Orient blade face outward/forward so broad gleaming face reads in both front & 3/4 views
            up_h = Vector((0.55 * side, -0.55, 0.62)).normalized()
            u_v, v_v = core.ortho_frame(tan, up_h)
            # Chord width swells broadly along mid-scythe then sweeps to a razor point
            w_cur = 0.215 * (0.48 + 0.64 * math.sin(math.pi * (u ** 0.75))) * (1.0 - 0.86 * (u ** 2.6))
            w_cur = max(0.010, w_cur)
            t_spine = max(0.008, 0.058 * (1.0 - 0.72 * u))
            # Asymmetric wedge airfoil: thick beveled dorsal spine (+u_v) -> thin razor inner cutting edge (-u_v)
            rings.append([
                p + u_v * (w_cur * 0.48),
                p + u_v * (w_cur * 0.34) + v_v * (t_spine * 0.56),
                p - u_v * (w_cur * 0.14) + v_v * (t_spine * 0.32),
                p - u_v * (w_cur * 0.56),
                p - u_v * (w_cur * 0.14) - v_v * (t_spine * 0.32),
                p + u_v * (w_cur * 0.34) - v_v * (t_spine * 0.56),
            ])
        vr = body.loft(
            rings,
            lambda _k, idx: "kab_ivory_sh" if idx in (0, 5) else "kab_ivory",
            cap_start="kab_dk",
        )
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tan_end * 0.030, "kab_ivory")

    # Sleek sculpted curved trilobite dome-blade head crest sweeping cleanly backward over Joe's face
    body.tag = "head"
    hz, hy = head_c[2], head_c[1]
    with L.mat_slot(body, "gloss"):
        # Smooth crescent-arched horseshoe-crab carapace helmet curving down around temples & back to wing-blades
        visor_rings = [
            [
                Vector((0.0, hy - 0.152, hz + 0.060)),
                Vector((0.165, hy - 0.095, hz + 0.032)),
                Vector((0.285, hy + 0.025, hz - 0.028)),
                Vector((0.365, hy + 0.245, hz + 0.035)),
                Vector((0.0, hy + 0.150, hz + 0.055)),
                Vector((-0.365, hy + 0.245, hz + 0.035)),
                Vector((-0.285, hy + 0.025, hz - 0.028)),
                Vector((-0.165, hy - 0.095, hz + 0.032)),
            ],
            [
                Vector((0.0, hy - 0.172, hz + 0.105)),
                Vector((0.195, hy - 0.085, hz + 0.075)),
                Vector((0.345, hy + 0.055, hz + 0.015)),
                Vector((0.425, hy + 0.295, hz + 0.092)),
                Vector((0.0, hy + 0.145, hz + 0.115)),
                Vector((-0.425, hy + 0.295, hz + 0.092)),
                Vector((-0.345, hy + 0.055, hz + 0.015)),
                Vector((-0.195, hy - 0.085, hz + 0.075)),
            ],
            [
                Vector((0.0, hy - 0.115, hz + 0.152)),
                Vector((0.150, hy - 0.045, hz + 0.135)),
                Vector((0.255, hy + 0.075, hz + 0.085)),
                Vector((0.295, hy + 0.245, hz + 0.142)),
                Vector((0.0, hy + 0.115, hz + 0.162)),
                Vector((-0.295, hy + 0.245, hz + 0.142)),
                Vector((-0.255, hy + 0.075, hz + 0.085)),
                Vector((-0.150, hy - 0.045, hz + 0.135)),
            ],
            [
                Vector((0.0, hy - 0.035, hz + 0.190)),
                Vector((0.075, hy + 0.015, hz + 0.184)),
                Vector((0.120, hy + 0.075, hz + 0.166)),
                Vector((0.115, hy + 0.165, hz + 0.186)),
                Vector((0.0, hy + 0.095, hz + 0.192)),
                Vector((-0.115, hy + 0.165, hz + 0.186)),
                Vector((-0.120, hy + 0.075, hz + 0.166)),
                Vector((-0.075, hy + 0.015, hz + 0.184)),
            ],
        ]
        body.loft(
            visor_rings,
            lambda k, i: "kab_dk" if k == 0 else ("kab_brown_hi" if k >= 2 else "kab_brown"),
            cap_start="kab_dk",
            cap_end="kab_brown_hi",
        )
        # Integrated sweeping rear crescent trilobite blade tips + recessed dorsal eye slits + flush keel
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.24 * side, hy + 0.08, hz + 0.045),
                (0.41 * side, hy + 0.26, hz + 0.115),
                (0.50 * side, hy + 0.48, hz + 0.215),
                0.175,
                0.185,
                0.048,
                "kab_brown",
                "kab_dk",
                up_hint=Vector((-0.35 * side, 0.0, 0.94)),
            )
            body.sphere((0.112 * side, hy - 0.092, hz + 0.132), 0.022, 0.038, 0.012, "kab_slate", segs=8, rings=4)
        L.catmull_tube(
            body,
            [(0.0, hy - 0.15, hz + 0.105), (0.0, hy - 0.02, hz + 0.182), (0.0, hy + 0.12, hz + 0.190)],
            [(0.020, 0.016), (0.024, 0.018), (0.018, 0.014)],
            segs=6,
            samples=1,
            pal_fn="kab_dk",
            cap_start="kab_dk",
            cap_end="kab_dk",
        )

    # Segmented chitinous brown armored torso with flush dark-slate carapace chest segments
    body.tag = "body"
    hip_z, top_z = 0.28, 0.74
    segs_t = 16
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.165, 0.136, 0.156),
            (hip_z + 0.10, 0.03, 0.148, 0.132, 0.138),
            (hip_z + 0.21, -0.01, 0.208, 0.164, 0.168),
            (hip_z + 0.32, -0.04, 0.268, 0.202, 0.198),
            (top_z - 0.06, -0.08, 0.242, 0.185, 0.185),
            (top_z, -0.11, 0.128, 0.108, 0.118),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_chest = core.ring_front_set(segs_t, 2)
    with L.mat_slot(body, "matte"):
        body.loft(
            [torso.ring(z, segs_t) for z in torso.z],
            lambda k, i: ("kab_plate" if k >= 3 else "kab_slate") if (i in front_chest and k >= 1) else ("kab_brown" if k >= 3 else "kab_dk"),
            cap_start="kab_dk",
            cap_end="kab_dk",
        )
        # Flush curved segmented dark-slate & chitin chest armor ribs hugging torso cleanly
        for pz, pw, pal_rib in (
            (0.355, 0.136, "kab_plate"),
            (0.435, 0.165, "kab_slate_lt"),
            (0.515, 0.198, "kab_plate"),
            (0.595, 0.190, "kab_slate_lt"),
        ):
            cy_p, _, ryf_p, _ = torso.at(pz)
            L.catmull_tube(
                body,
                [
                    (-pw, cy_p - ryf_p * 0.20, pz + 0.016),
                    (-pw * 0.55, cy_p - ryf_p * 0.78, pz + 0.004),
                    (0.0, cy_p - ryf_p * 0.94, pz - 0.008),
                    (pw * 0.55, cy_p - ryf_p * 0.78, pz + 0.004),
                    (pw, cy_p - ryf_p * 0.20, pz + 0.016),
                ],
                [(0.016, 0.024), (0.022, 0.028), (0.026, 0.032), (0.022, 0.028), (0.016, 0.024)],
                segs=6,
                samples=1,
                pal_fn=pal_rib,
                cap_start="kab_dk",
                cap_end="kab_dk",
                up_hint=Vector((0, 0, 1)),
            )

        L.neck_bridge(body, (0.0, -0.10, top_z - 0.02), 0.114, 0.102, head_c, (1, 1, 1), "kab_dk", pal_front="kab_slate", head_r=head_r)

    # Dorsal chitin carapace back-shield & 3 sharp dorsal spine fins
    with L.mat_slot(body, "gloss"):
        body.sphere((0.0, 0.08, 0.54), 0.235, 0.150, 0.215, "kab_brown", segs=12, rings=7)
        for sz in (0.43, 0.54, 0.65):
            L.curved_blade(
                body,
                (0.0, 0.15, sz),
                (0.0, 0.26, sz + 0.06),
                (0.0, 0.36, sz + 0.14),
                0.058,
                0.048,
                0.026,
                "kab_brown_hi",
                "kab_dk",
                up_hint=Vector((1, 0, 0)),
            )

    # Muscular articulated mantis arms + HUGE gleaming curved ivory scythe blades
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.25 * side, -0.04, 0.66))
        body.sphere(sh + Vector((0.0, 0.0, 0.015)), 0.098, 0.086, 0.080, "kab_dk", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.41 * side, -0.08, 0.55))
        wr = Vector((0.37 * side, -0.26, 0.62))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.062, 0.056), (0.058, 0.052), (0.054, 0.050)],
                segs=10,
                samples=2,
                pal_fn="kab_brown",
                cap_start="kab_dk",
                cap_end="kab_dk",
            )
            # Armored mantis wrist cuff & sweeping elbow spur
            body.sphere(wr, 0.064, 0.062, 0.060, "kab_dk", segs=8, rings=5)
            L.curved_blade(
                body,
                el + Vector((0.01 * side, 0.02, -0.01)),
                el + Vector((0.08 * side, 0.10, 0.02)),
                el + Vector((0.12 * side, 0.20, 0.08)),
                0.072,
                0.054,
                0.030,
                "kab_dk",
                "kab_brown",
                up_hint=Vector((0, 0, 1)),
            )
        with L.mat_slot(body, "gloss"):
            _mantis_scythe(wr, side)

    # Sleek raptor hind legs with armored knee spurs & 2-clawed feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        fx = 0.158 * side
        body.sphere((fx * 0.88, 0.01, hip_z + 0.02), 0.108, 0.114, 0.106, "kab_brown", segs=10, rings=5)
        body.tag = tag
        knee = Vector((fx * 1.06, -0.07, hip_z * 0.54))
        body.limb(
            [
                ((fx * 0.90, 0.01, hip_z + 0.01), 0.098, 0.104),
                (knee, 0.062, 0.066),
                ((fx, 0.01, 0.042), 0.046, 0.050),
            ],
            "kab_brown",
            segs=9,
            cap_start="kab_brown",
            cap_end="kab_dk",
        )
        body.cone(knee, knee + Vector((0.015 * side, -0.075, 0.035)), (0.034, 0.008), "kab_dk", segs=5)
        L.arched_paw(body, fx, -0.050, 0.0, 0.126, 0.185, 0.058, "kab_dk", pal_claw="kab_ivory", claw_count=2)

    # Sharp tapered armored fossil tail
    body.tag = "tail"
    with L.mat_slot(body, "gloss"):
        L.catmull_tube(
            body,
            [(0.0, 0.14, 0.30), (0.0, 0.40, 0.24), (0.0, 0.68, 0.33), (0.0, 0.88, 0.46)],
            [(0.080, 0.072), (0.054, 0.050), (0.030, 0.028), (0.008, 0.008)],
            segs=9,
            samples=2,
            pal_fn=lambda k, _i: "kab_brown" if k % 2 == 0 else "kab_dk",
            cap_start="kab_dk",
            cap_end="kab_brown",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.10, top_z)),
        ("Head", "Body", (0.0, -0.10, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.30), (0.0, 0.64, 0.34)),
        ("Arm.L", "Body", (0.22, -0.04, 0.66), (0.37, -0.26, 0.62)),
        ("Arm.R", "Body", (-0.22, -0.04, 0.66), (-0.37, -0.26, 0.62)),
        ("Leg.L", "Root", (0.15, 0.0, hip_z), (0.15, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.15, 0.0, hip_z), (-0.15, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15. AERODACTYL (#142) — Fierce pterosaur jaw/crest + jagged wings with teal underside
# --------------------------------------------------------------------------------------
def build_aerodactyljoe_ob(spec: dict):
    """Fierce prehistoric regal lavender-grey Gen-1 Aerodactyl pterosaur: massive sweeping
    jagged bat-dragon wings with muscular wing-arms, clawed wing-thumbs & thick sculpted
    cambered lavender-violet membranes; swept-back twin cranial horns; serrated lower jaw
    with ivory fangs cleanly below Joe's chin; muscular torso & clawed raptor talons;
    and a long sweeping barbed arrow-tipped pterosaur tail.
    """
    head_c = (0.0, -0.21, 0.75)
    head_r = (0.155, 0.162, 0.132)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "aero_stone": "#a69eb4",
            "aero_stone_hi": "#c6bed4",
            "aero_stone_dk": "#756d84",
            "aero_wing": "#7d4696",
            "aero_wing_hi": "#9a5db6",
            "aero_wing_dk": "#562c6c",
            "aero_claw": "#f2ece0",
            "aero_mouth": "#261822",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="aero_stone",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _cambered_wing_membrane(
        side: int,
        lead_pts: list[Vector],
        trail_pts: list[Vector],
        camber_scales: list[float],
    ) -> None:
        """Loft a thick, 3D cambered, faceted watertight airfoil wing membrane (zero flat plank!)."""
        n_span = len(lead_pts)
        rings = []
        for k in range(n_span):
            l_p = lead_pts[k]
            t_p = trail_pts[k]
            chord = t_p - l_p
            tan_s = lead_pts[min(k + 1, n_span - 1)] - lead_pts[max(k - 1, 0)]
            if tan_s.length < 1e-6:
                tan_s = Vector((side, 0.0, 0.0))
            else:
                tan_s.normalize()
            nrm = chord.cross(tan_s)
            if nrm.length < 1e-6:
                nrm = Vector((0.0, -1.0, 0.0))
            else:
                nrm.normalize()
            if nrm.y > 0.0:
                nrm = -nrm
            cmb = camber_scales[k]
            t_le = 0.011 * (1.0 - 0.35 * (k / max(1, n_span - 1)))
            t_te = 0.004
            c_mid1 = l_p + chord * 0.34
            c_mid2 = l_p + chord * 0.68
            ring = [
                l_p + nrm * t_le,
                c_mid1 + nrm * (0.024 * cmb + 0.014),
                c_mid2 + nrm * (0.018 * cmb + 0.010),
                t_p + nrm * t_te,
                t_p - nrm * t_te,
                c_mid2 - nrm * 0.005,
                c_mid1 - nrm * 0.003,
                l_p - nrm * t_le,
            ]
            rings.append(ring[::-1] if side < 0 else ring)

        def _mem_pal(k: int, i: int) -> str:
            # Mirror ring vertex index when side < 0 for strict L/R color symmetry
            ii = (7 - i) if side < 0 else i
            if ii in (3, 4, 5, 6):
                return "aero_wing_dk"
            if ii == 0 or (k % 2 == 0 and ii == 1):
                return "aero_wing_hi"
            return "aero_wing"

        body.loft(rings, _mem_pal, closed=True, cap_start="aero_wing_dk", cap_end="aero_wing_dk")

    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    with L.mat_slot(body, "matte"):
        # Elongated swept-back twin prehistoric cranial crest horns deeply seated inside skull
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.074 * side, hy - 0.01, hz + head_r[2] * 0.30),
                    (0.122 * side, hy + 0.21, hz + head_r[2] * 0.56 + 0.05),
                    (0.168 * side, hy + 0.52, hz + head_r[2] * 0.58 + 0.12),
                ],
                [(0.068, 0.064), (0.044, 0.040), (0.007, 0.007)],
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: "aero_stone_dk" if k >= 4 else "aero_stone",
                cap_start="aero_stone",
                cap_end="aero_stone_dk",
            )
            # Tightly sculpted orbital brow ridge integrated cleanly along upper temple
            L.curved_blade(
                body,
                (0.040 * side, hy - head_r[1] * 0.58, hz + head_r[2] * 0.56),
                (0.088 * side, hy - head_r[1] * 0.36, hz + head_r[2] * 0.64),
                (0.118 * side, hy + 0.02, hz + head_r[2] * 0.54),
                0.036,
                0.028,
                0.018,
                "aero_stone_dk",
                "aero_stone",
                up_hint=Vector((0, -0.35, 0.94)),
            )
            # Muscular jaw-hinge flange
            body.sphere((0.116 * side, hy + 0.02, hz - 0.048), 0.046, 0.056, 0.042, "aero_stone_dk", segs=8, rings=4)

        # Central sagittal crest fin rooted deeply in skull crown
        L.curved_blade(
            body,
            (0.0, hy - 0.02, hz + head_r[2] * 0.55),
            (0.0, hy + 0.18, hz + head_r[2] * 0.86 + 0.03),
            (0.0, hy + 0.34, hz + head_r[2] * 0.74 + 0.04),
            0.054,
            0.042,
            0.024,
            "aero_stone_dk",
            "aero_stone",
            up_hint=Vector((0, -0.3, 0.95)),
        )

        # Fierce sculpted serrated pterosaur lower jaw angled naturally below Joe's chin (zero clipping!)
        jaw_rings = [
            [
                Vector((-0.112, hy - 0.02, hz - 0.068)),
                Vector((0.112, hy - 0.02, hz - 0.068)),
                Vector((0.114, hy - 0.01, hz - 0.118)),
                Vector((0.0, hy - 0.01, hz - 0.156)),
                Vector((-0.114, hy - 0.01, hz - 0.118)),
            ],
            [
                Vector((-0.088, hy - 0.13, hz - 0.092)),
                Vector((0.088, hy - 0.13, hz - 0.092)),
                Vector((0.088, hy - 0.12, hz - 0.138)),
                Vector((0.0, hy - 0.12, hz - 0.168)),
                Vector((-0.088, hy - 0.12, hz - 0.138)),
            ],
            [
                Vector((-0.054, hy - 0.23, hz - 0.116)),
                Vector((0.054, hy - 0.23, hz - 0.116)),
                Vector((0.054, hy - 0.22, hz - 0.150)),
                Vector((0.0, hy - 0.22, hz - 0.170)),
                Vector((-0.054, hy - 0.22, hz - 0.150)),
            ],
            [
                Vector((-0.016, hy - 0.30, hz - 0.132)),
                Vector((0.016, hy - 0.30, hz - 0.132)),
                Vector((0.018, hy - 0.29, hz - 0.152)),
                Vector((0.0, hy - 0.29, hz - 0.162)),
                Vector((-0.018, hy - 0.29, hz - 0.152)),
            ],
        ]
        body.loft(
            jaw_rings,
            lambda k, i: "aero_mouth" if i == 0 else ("aero_stone_dk" if i in (2, 3) else "aero_stone"),
            closed=True,
            cap_start="aero_stone_dk",
            cap_end="aero_stone",
        )

    with L.mat_slot(body, "gloss"):
        # Sharp ivory serrated prehistoric fangs along lower jaw rim (zero face clipping)
        for side in (1, -1):
            for dy_t, dx_t, dz_t, h_t in (
                (0.10, 0.082, -0.086, 0.036),
                (0.17, 0.062, -0.102, 0.038),
                (0.24, 0.038, -0.118, 0.034),
            ):
                body.cone(
                    (dx_t * side, hy - dy_t, hz + dz_t),
                    (dx_t * 0.88 * side, hy - dy_t - 0.014, hz + dz_t + h_t),
                    0.015,
                    "aero_claw",
                    segs=5,
                    r_tip=0.002,
                )

    # Muscular V-tapered prehistoric pterosaur torso + keeled chest + dorsal vertebral spines
    body.tag = "body"
    hip_z, top_z = 0.26, 0.65
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.12, 0.145, 0.135, 0.155),
            (hip_z + 0.10, 0.04, 0.195, 0.185, 0.195),
            (hip_z + 0.26, -0.07, 0.258, 0.238, 0.195),
            (top_z - 0.04, -0.14, 0.172, 0.152, 0.152),
            (top_z, -0.16, 0.125, 0.115, 0.122),
        ],
        pf=0.86,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        chest_hi = core.ring_front_set(16, 2)
        body.loft(
            [torso.ring(z, 16) for z in torso.z],
            lambda k, i: "aero_stone_hi" if (k in (1, 2) and i in chest_hi) else "aero_stone",
            closed=True,
            cap_start="aero_stone_dk",
            cap_end="aero_stone",
        )
        # Sculpted back dorsal osteoderm spine blades
        for bz, by, br in ((0.55, 0.06, 0.044), (0.45, 0.13, 0.042), (0.34, 0.17, 0.036)):
            L.curved_blade(
                body,
                (0.0, by - 0.01, bz),
                (0.0, by + 0.05, bz + 0.03),
                (0.0, by + 0.09, bz + 0.05),
                br,
                br * 0.72,
                0.022,
                "aero_stone_dk",
                "aero_stone",
                up_hint=Vector((0, 0.4, 0.92)),
            )
        L.neck_bridge(body, (0.0, -0.16, top_z - 0.02), 0.118, 0.112, head_c, (1, 1, 1), "aero_stone", head_r=head_r)

    # Massive sweeping jagged bat-dragon wings with muscular wing-arms, clawed wing-thumbs & 3D cambered membranes
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.185 * side, -0.04, 0.56))
        body.sphere(sh, 0.088, 0.086, 0.084, "aero_stone_dk", segs=10, rings=6)

        body.tag = tag
        el = Vector((0.46 * side, 0.02, 0.72))
        wr = Vector((0.78 * side, -0.02, 0.96))
        tp = Vector((1.58 * side, 0.20, 1.24))

        f1 = Vector((1.28 * side, 0.22, 0.68))
        f2 = Vector((0.96 * side, 0.20, 0.42))
        f3 = Vector((0.64 * side, 0.16, 0.50))
        fl = Vector((0.18 * side, 0.06, 0.30))

        with L.mat_slot(body, "matte"):
            # Muscular wing-arm leading edge (humerus -> forearm -> wrist -> sweeping primary spar)
            L.catmull_tube(
                body,
                [sh, el, wr, wr.lerp(tp, 0.5), tp],
                [(0.062, 0.056), (0.048, 0.044), (0.044, 0.040), (0.028, 0.026), (0.014, 0.014)],
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: "aero_stone_hi" if k <= 3 else "aero_stone",
                cap_start="aero_stone_dk",
                cap_end="aero_stone",
            )
            # Prominent sculpted wing-hand boss & twin/triple fierce curved wing-thumb claws at wrist
            body.sphere(wr, 0.046, 0.044, 0.046, "aero_stone_dk", segs=8, rings=5)
            with L.mat_slot(body, "gloss"):
                for cx_o, cy_o, cz_o, r_c in (
                    (0.02 * side, -0.04, 0.10, 0.020),
                    (-0.04 * side, -0.035, 0.085, 0.016),
                    (0.07 * side, -0.03, 0.075, 0.014),
                ):
                    c_base = wr + Vector((cx_o * 0.3, cy_o * 0.3, 0.02))
                    c_mid = wr + Vector((cx_o * 0.7, cy_o * 0.8, cz_o * 0.65))
                    c_tip = wr + Vector((cx_o, cy_o * 1.2, cz_o))
                    L.catmull_tube(
                        body,
                        [c_base, c_mid, c_tip],
                        [(r_c, r_c), (r_c * 0.65, r_c * 0.65), (0.002, 0.002)],
                        segs=6,
                        samples=2,
                        pal_fn="aero_claw",
                        cap_start="aero_stone_dk",
                        cap_end="aero_claw",
                    )

            # 3 sculpted tapering finger spars fanning cleanly along cambered membrane surface
            for f_tip in (f1, f2, f3):
                L.catmull_tube(
                    body,
                    [wr, wr.lerp(f_tip, 0.50) + Vector((0.0, -0.012, 0.0)), f_tip],
                    [(0.026, 0.024), (0.018, 0.017), (0.011, 0.011)],
                    segs=6,
                    samples=2,
                    pal_fn="aero_stone",
                    cap_start="aero_stone_dk",
                    cap_end="aero_stone",
                )

            # Thick 3D cambered faceted lavender-violet wing membrane spanning 9 stations (zero plank board!)
            lead_pts = [
                sh,
                el,
                el.lerp(wr, 0.55),
                wr,
                wr.lerp(tp, 0.25),
                wr.lerp(tp, 0.48),
                wr.lerp(tp, 0.72),
                wr.lerp(tp, 0.88),
                wr.lerp(tp, 0.98),
            ]
            trail_pts = [
                fl,
                fl.lerp(f3, 0.55) + Vector((0.0, 0.03, -0.03)),
                f3,
                f3.lerp(f2, 0.52) + Vector((0.0, 0.03, 0.03)),
                f2,
                f2.lerp(f1, 0.52) + Vector((0.0, 0.02, 0.04)),
                f1,
                f1.lerp(tp, 0.52) + Vector((-0.02 * side, 0.02, 0.02)),
                wr.lerp(tp, 0.98) + Vector((0.0, 0.03, -0.03)),
            ]
            camber_scales = [0.6, 0.9, 1.0, 1.1, 1.1, 1.0, 0.9, 0.7, 0.3]
            _cambered_wing_membrane(side, lead_pts, trail_pts, camber_scales)

    # Muscular clawed dinosaur legs & 3-taloned raptor feet grounded cleanly at z=0
    with L.mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.125 * side, 0.03, hip_z + 0.02), 0.105, 0.115, 0.112, "aero_stone", segs=10, rings=6)
            body.tag = tag
            body.sphere((0.138 * side, 0.02, hip_z + 0.01), 0.098, 0.108, 0.105, "aero_stone", segs=10, rings=6)
            L.biped_leg(
                body,
                side,
                tag,
                0.138,
                hip_z,
                0.080,
                0.042,
                "aero_stone",
                "aero_stone_dk",
                pal_claw="aero_claw",
                claw_count=3,
                foot_size=(0.135, 0.185, 0.056),
            )

        # Long sweeping sinuous tail ending in a sharp sculpted 3D barbed arrow-spear tip
        body.tag = "tail"
        t_pts = [(0.0, 0.16, 0.28), (0.0, 0.52, 0.22), (0.0, 0.88, 0.36), (0.0, 1.18, 0.60)]
        L.catmull_tube(
            body,
            t_pts,
            [(0.084, 0.080), (0.056, 0.052), (0.038, 0.036), (0.024, 0.024)],
            segs=9,
            samples=4,
            pal_fn=lambda k, _i: "aero_stone_dk" if k >= 9 else "aero_stone",
            cap_start="aero_stone",
            cap_end="aero_stone_dk",
        )
        # Sculpted 3D diamond/barbed arrow-spear tip with dorsal keel ridge
        body.bevel_plate(
            [(0.0, 1.12, 0.56), (0.30, 1.04, 0.48), (0.0, 1.48, 0.80), (-0.30, 1.04, 0.48)],
            0.044,
            "aero_stone_hi",
            "aero_stone_dk",
            "aero_stone_dk",
            bevel=0.20,
        )
        body.cone((0.0, 1.15, 0.59), (0.0, 1.48, 0.80), 0.036, "aero_stone_hi", segs=4)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.16, top_z)),
        ("Head", "Body", (0.0, -0.16, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.27), (0.0, 1.08, 0.56)),
        ("Arm.L", "Body", (0.185, -0.04, 0.56), (1.24, 0.20, 1.02)),
        ("Arm.R", "Body", (-0.185, -0.04, 0.56), (-1.24, 0.20, 1.02)),
        ("Leg.L", "Root", (0.135, 0.02, hip_z), (0.138, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.02, hip_z), (-0.138, -0.04, 0.02)),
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
    """Regal, majestic high-detail Gen-1 Articuno legendary ice-phoenix:
    sleek cerulean-blue bird torso with flush sculpted frost-white diamond chest plumage,
    rich 3-feathered sculpted royal sapphire-blue head crest sweeping cleanly upward/back,
    crisp hooked grey beak below Joe's chin, wide sweeping multi-layered crystalline ice-wings
    with sculpted glacial feather tiers seated solidly in shoulders, slender grey talons,
    and an iconic long graceful flowing ribbon-like icy-blue streamer tail.
    """
    head_c = (0.0, -0.11, 0.82)
    head_r = (0.156, 0.148, 0.132)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "art_crest": "#1e4fd6",
            "art_crest_hi": "#3674ea",
            "art_frost": "#e8f5ff",
            "art_frost_sh": "#c4e2fa",
            "art_ice": "#8fd0fc",
            "art_beak": "#94a3b8",
            "art_beak_dk": "#475569",
            "art_claw": "#334155",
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

    # Rich 3-feathered sculpted royal sapphire-blue head crest seated deeply inside skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.72
    with L.mat_slot(body, "matte"):
        crest_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.56))
        body.sphere(crest_root, 0.072, 0.074, 0.060, "art_crest", segs=10, rings=5)

        def _crest_plume(p_root: Vector, p_mid1: Vector, p_mid2: Vector, p_tip: Vector, w_max: float, th: float, pal_t: str, pal_b: str, up_h: Vector):
            pts = core.catmull([p_root, p_mid1, p_mid2, p_tip], samples=2)
            m = len(pts)
            rings = []
            for i, p in enumerate(pts):
                u = i / max(1, m - 1)
                tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
                u_v, v_v = core.ortho_frame(tan, up_h)
                # Lanceolate diamond feather profile: narrow root -> wide mid/upper diamond -> sharp tip
                env_w = 0.36 + 0.72 * math.sin(math.pi * (u ** 0.78))
                w_cur = max(0.008, w_max * env_w * (1.0 - 0.85 * (u ** 2.6)))
                t_cur = max(0.005, th * (1.0 - 0.70 * u))
                hw, ht = w_cur * 0.5, t_cur * 0.5
                rings.append([
                    p + u_v * hw,
                    p + u_v * (hw * 0.36) + v_v * (ht * 0.82),
                    p + v_v * ht,
                    p - u_v * (hw * 0.36) + v_v * (ht * 0.82),
                    p - u_v * hw,
                    p - u_v * (hw * 0.36) - v_v * (ht * 0.65),
                    p - v_v * (ht * 0.80),
                    p + u_v * (hw * 0.36) - v_v * (ht * 0.65),
                ])
            vr = body.loft(rings, lambda _k, idx: pal_t if idx <= 4 else pal_b, cap_start=pal_b)
            tan_end = (pts[-1] - pts[-2]).normalized()
            body.fan(vr[-1], p_tip + tan_end * 0.012, pal_t)

        # Center tallest crest plume
        _crest_plume(
            crest_root + Vector((0.0, -0.015, 0.0)),
            Vector((0.0, head_c[1] + 0.05, hz + 0.16)),
            Vector((0.0, head_c[1] + 0.18, hz + 0.34)),
            Vector((0.0, head_c[1] + 0.32, hz + 0.45)),
            0.128,
            0.036,
            "art_crest_hi",
            "art_crest",
            Vector((0.0, -1.0, 0.25)),
        )
        # Left & Right sweeping crown crest plumes (regal tighter trident crown sweeping backward)
        for side in (1, -1):
            _crest_plume(
                crest_root + Vector((0.020 * side, -0.005, -0.005)),
                Vector((0.062 * side, head_c[1] + 0.07, hz + 0.13)),
                Vector((0.115 * side, head_c[1] + 0.19, hz + 0.27)),
                Vector((0.155 * side, head_c[1] + 0.32, hz + 0.35)),
                0.108,
                0.032,
                "art_crest",
                "art_crest_hi",
                Vector((0.16 * side, -1.0, 0.28)),
            )

    # Crisp hooked grey raptor beak cleanly below Joe's chin
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        b_base = Vector((hx, hy - ry_h * 0.72, hz_b - rz_h * 0.56))
        b_mid = Vector((hx, hy - ry_h * 0.92 - 0.065, hz_b - rz_h * 0.58 - 0.008))
        b_tip = Vector((hx, hy - ry_h * 0.94 - 0.108, hz_b - rz_h * 0.60 - 0.036))
        L.curved_blade(body, b_base, b_mid, b_tip, 0.058, 0.040, 0.034, "art_beak", "art_beak_dk", up_hint=Vector((0, 0, 1)))

    # Sleek cerulean-blue bird torso + flush sculpted frost-white diamond chest plumage
    body.tag = "body"
    hip_z, top_z = 0.29, 0.68
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.135, 0.125, 0.145),
            (hip_z + 0.12, 0.01, 0.215, 0.195, 0.195),
            (hip_z + 0.27, -0.05, 0.205, 0.188, 0.185),
            (top_z, -0.09, 0.115, 0.105, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs_t = 16
    front_2 = core.ring_front_set(segs_t, 2)
    front_1 = core.ring_front_set(segs_t, 1)
    with L.mat_slot(body, "matte"):
        def _art_torso_pal(k, i):
            if k in (1, 2):
                return "art_frost" if i in front_2 else "main"
            return "art_frost" if i in front_1 else "main"

        body.loft([torso.ring(z, segs_t) for z in torso.z], _art_torso_pal, cap_start="main", cap_end="main")
        L.neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.106, 0.096, head_c, (1, 1, 1), "main", pal_front="art_frost", segs=12, head_r=head_r)

        # Flush sculpted frost-white diamond breast plumage overlay (sleek & cohesive, zero steps!)
        chest_rows = [
            (0.63, -0.172, 0.082, 0.062),
            (0.55, -0.222, 0.155, 0.070),
            (0.46, -0.236, 0.168, 0.072),
            (0.37, -0.204, 0.126, 0.064),
            (0.28, -0.152, 0.052, 0.048),
        ]
        chest_rings = []
        for cz, cy, cw, cd in chest_rows:
            chest_rings.append([
                Vector((0.0, cy - cd * 0.42, cz)),
                Vector((cw * 0.55, cy - cd * 0.20, cz)),
                Vector((cw, cy + cd * 0.35, cz)),
                Vector((0.0, cy + cd * 0.85, cz)),
                Vector((-cw, cy + cd * 0.35, cz)),
                Vector((-cw * 0.55, cy - cd * 0.20, cz)),
            ])
        body.loft(
            chest_rings,
            lambda k, _i: "art_frost_sh" if k >= 3 else "art_frost",
            closed=True,
            cap_start="art_frost",
            cap_end="art_frost_sh",
        )

    # Wide sweeping multi-layered crystalline ice-wings seated solidly in shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.17 * side, 0.0, 0.59), 0.074, 0.070, 0.070, "main", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.17 * side, 0.0, 0.59))
        el = Vector((0.48 * side, 0.05, 0.78))
        wr = Vector((0.86 * side, 0.12, 0.95))
        tp = Vector((1.28 * side, 0.22, 1.12))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.062, 0.060, 0.058, "main", segs=8, rings=5)
            L.catmull_tube(
                body,
                [sh, el, wr, tp],
                [(0.056, 0.048), (0.048, 0.042), (0.038, 0.032), (0.020, 0.018)],
                segs=8,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="art_ice",
            )
            spar = core.catmull([sh, el, wr, tp], samples=5)
            # Tier 1 (Primary & secondary sweeping flight feathers — 10 broad overlapping blades)
            flight_specs = (
                (0.08, 0.22, 0.22, -0.34, 0.165),
                (0.18, 0.30, 0.26, -0.30, 0.175),
                (0.28, 0.38, 0.28, -0.24, 0.180),
                (0.38, 0.45, 0.30, -0.18, 0.180),
                (0.48, 0.51, 0.31, -0.11, 0.178),
                (0.58, 0.56, 0.31, -0.04, 0.172),
                (0.68, 0.59, 0.30, 0.03, 0.162),
                (0.78, 0.60, 0.28, 0.10, 0.148),
                (0.88, 0.56, 0.25, 0.16, 0.130),
                (0.97, 0.46, 0.20, 0.22, 0.105),
            )
            for t_u, f_len, f_back, f_drop, f_w in flight_specs:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, 0.014, -0.012))
                m = b + Vector((f_len * 0.50 * side, f_back * 0.52, f_drop * 0.45))
                t = b + Vector((f_len * side, f_back, f_drop))
                pal_t = "art_frost" if t_u > 0.78 else "art_ice"
                L.curved_blade(body, b, m, t, f_w * 1.12, f_w * 1.28, 0.026, pal_t, "art_ice", up_hint=Vector((0.0, 0.88, 0.42)))

            # Tier 2 (Mid cerulean covert feathers — 8 overlapping blades)
            mid_specs = (
                (0.12, 0.18, 0.16, -0.16, 0.130),
                (0.24, 0.24, 0.18, -0.13, 0.136),
                (0.36, 0.28, 0.20, -0.09, 0.140),
                (0.48, 0.32, 0.20, -0.04, 0.138),
                (0.60, 0.34, 0.20, 0.02, 0.132),
                (0.72, 0.33, 0.18, 0.07, 0.124),
                (0.84, 0.30, 0.16, 0.12, 0.112),
                (0.94, 0.24, 0.13, 0.16, 0.096),
            )
            for t_u, f_len, f_back, f_drop, f_w in mid_specs:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                m = b + Vector((f_len * 0.50 * side, f_back * 0.52, f_drop * 0.46 + 0.02))
                t = b + Vector((f_len * side, f_back, f_drop + 0.03))
                L.curved_blade(body, b, m, t, f_w * 1.08, f_w * 1.22, 0.024, "main", "art_ice", up_hint=Vector((0.0, 0.85, 0.50)))

            # Tier 3 (Upper shoulder/leading-edge crystalline sapphire-frost coverts — 6 crisp blades)
            top_specs = (
                (0.14, 0.14, 0.09, -0.04, 0.102, "art_crest_hi"),
                (0.28, 0.18, 0.11, -0.02, 0.108, "main"),
                (0.44, 0.20, 0.12, 0.02, 0.108, "art_crest_hi"),
                (0.60, 0.20, 0.12, 0.06, 0.102, "main"),
                (0.76, 0.18, 0.10, 0.10, 0.094, "art_frost"),
                (0.90, 0.15, 0.08, 0.13, 0.082, "art_frost"),
            )
            for t_u, f_len, f_back, f_drop, f_w, pal_c in top_specs:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.012, 0.018))
                m = b + Vector((f_len * 0.50 * side, f_back * 0.50, f_drop * 0.50 + 0.025))
                t = b + Vector((f_len * side, f_back, f_drop + 0.04))
                L.curved_blade(body, b, m, t, f_w, f_w * 1.14, 0.022, pal_c, "main", up_hint=Vector((0.0, 0.82, 0.56)))

    # Slender grey talons grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.11 * side, 0.0, hip_z), 0.070, 0.070, 0.068, "main", segs=8, rings=5)
        L.biped_leg(body, side, tag, 0.11, hip_z, 0.048, 0.028, "art_beak_dk", "art_beak", pal_claw="art_claw", claw_count=3, foot_size=(0.100, 0.144, 0.044))

    # Iconic long graceful flowing ribbon-like icy-blue streamer tail
    body.tag = "tail"
    tail_ctrl = [
        (0.0, 0.14, 0.31),
        (0.08, 0.44, 0.19),
        (0.20, 0.78, 0.20),
        (0.22, 1.04, 0.35),
        (0.10, 1.12, 0.54),
        (-0.10, 1.02, 0.64),
        (-0.24, 0.86, 0.60),
        (-0.24, 0.72, 0.46),
        (-0.16, 0.64, 0.32),
    ]
    tail_rads = [
        (0.115, 0.028),
        (0.155, 0.024),
        (0.175, 0.022),
        (0.170, 0.020),
        (0.150, 0.018),
        (0.125, 0.016),
        (0.095, 0.014),
        (0.055, 0.012),
        (0.014, 0.008),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            tail_ctrl,
            tail_rads,
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: "art_crest_hi" if k >= 15 else ("art_ice" if k >= 6 else "main"),
            cap_start="main",
            cap_end="art_frost",
            up_hint=Vector((0, 0, 1)),
        )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.31), (0.14, 0.76, 0.32)),
        ("Arm.L", "Body", (0.17, 0.0, 0.59), (0.94, 0.18, 0.94)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.59), (-0.94, 0.18, 0.94)),
        ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_zapdosjoe_ob(spec: dict):
    """Electrifying, dramatic, jagged lightning-plume golden-yellow & jet-black Gen-1 Zapdos
    rivaling Articuno & Moltres: fierce spiked electrified golden crown-crest deeply seated
    in skull, sleek sharp long golden-tan needle beak cleanly below Joe's chin, muscular
    faceted golden torso with layered black-and-gold electric ruff, massive wide soaring
    multi-layered jagged electric-bolt wings (bright golden-yellow upper lightning feathers
    over crisp jet-black jagged under-wing feathers), spiked lightning tail plumes, and
    fierce gripped raptor talons.
    """
    head_c = (0.0, -0.13, 0.84)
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
            "zap_beak_dk": "#a26210",
            "zap_claw": "#181a24",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="zap_gold",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _bolt_feather(p_root: Vector, p_mid: Vector, p_tip: Vector, w_base: float, w_mid: float, thick: float, pal_top: str, pal_bot: str, up_h: Vector):
        """Crisp faceted diamond-section jagged lightning-bolt feather blade."""
        pts = core.catmull([p_root, p_mid, p_tip], samples=2)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u_v, v_v = core.ortho_frame(tan, up_h)
            # Crisp electric zig-zag angular taper: wide shoulder -> sharp lance point
            if u < 0.45:
                w_cur = w_base * (1.0 - u * 0.20) + w_mid * (u * 0.45)
            else:
                w_cur = w_mid * max(0.06, 1.0 - ((u - 0.45) / 0.55) ** 1.35)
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
        vr = body.loft(rings, lambda _k, idx: pal_top if idx <= 4 else pal_bot, cap_start=pal_bot)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], p_tip + tan_end * 0.018, pal_top)

    # Fierce spiked electrified golden crown-crest deeply seated in skull + sleek sharp needle beak
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.72
    with L.mat_slot(body, "matte"):
        crest_root = Vector((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.54))
        body.sphere(crest_root, 0.095, 0.092, 0.068, "zap_gold", segs=10, rings=5)
        # Outer tall sunlit starburst spikes sweeping up & slightly back above Joe's brow
        for ang_deg, h_sp, y_back, w_sp, pal_sp in (
            (0, 0.44, 0.16, 0.086, "zap_hi"),
            (-26, 0.46, 0.17, 0.084, "zap_gold"),
            (26, 0.46, 0.17, 0.084, "zap_gold"),
            (-54, 0.38, 0.19, 0.074, "zap_hi"),
            (54, 0.38, 0.19, 0.074, "zap_hi"),
            (-78, 0.28, 0.20, 0.064, "zap_gold"),
            (78, 0.28, 0.20, 0.064, "zap_gold"),
        ):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.036, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.54))
            p2 = Vector((math.sin(a) * (0.08 + h_sp * 0.92), head_c[1] + y_back, hz + math.cos(a) * h_sp))
            p1 = p0.lerp(p2, 0.48) + Vector((0.0, -0.02, 0.035))
            _bolt_feather(p0, p1, p2, w_sp, w_sp * 0.92, 0.026, pal_sp, "zap_shade", Vector((0.0, -1.0, 0.30)))
        # Inner upper rear crown spikes adding spiky Gen-1 depth
        for ang_deg, h_sp in ((-15, 0.36), (15, 0.36), (-42, 0.32), (42, 0.32)):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.030, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.56))
            p2 = Vector((math.sin(a) * (0.07 + h_sp * 0.85), head_c[1] + 0.28, hz + math.cos(a) * h_sp * 0.86))
            p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.01, 0.04))
            _bolt_feather(p0, p1, p2, 0.068, 0.062, 0.022, "zap_hi", "zap_gold", Vector((0.0, -1.0, 0.35)))

    # Sleek sharp long golden-tan needle beak cleanly tucked below Joe's chin (zero face clip!)
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        b_base = Vector((hx, hy - ry_h * 0.70, hz_b - rz_h * 0.62))
        b_mid = Vector((hx, hy - ry_h * 0.90 - 0.130, hz_b - rz_h * 0.65 - 0.014))
        b_tip = Vector((hx, hy - ry_h * 0.92 - 0.275, hz_b - rz_h * 0.68 - 0.030))
        _bolt_feather(b_base, b_mid, b_tip, 0.084, 0.056, 0.050, "zap_beak", "zap_beak_dk", Vector((0, 0, 1)))

    # Muscular faceted golden thunderbird torso + layered golden & jet-black electric ruff
    body.tag = "body"
    hip_z, top_z = 0.30, 0.70
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.165, 0.155, 0.175),
            (hip_z + 0.13, 0.01, 0.245, 0.222, 0.222),
            (hip_z + 0.29, -0.05, 0.225, 0.205, 0.205),
            (top_z, -0.10, 0.126, 0.116, 0.122),
        ],
        pf=0.92,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, 16) for z in torso.z], "zap_gold", cap_start="zap_gold", cap_end="zap_gold")
        L.neck_bridge(body, (0.0, -0.09, top_z - 0.02), 0.112, 0.102, head_c, (1, 1, 1), "zap_gold", head_r=head_r)

        # Lower jet-black under-ruff electric spikes hugging the lower chest & sides
        for i in range(10):
            ang = -math.pi / 2 + math.pi / 10 + 2.0 * math.pi * i / 10
            ca, sa = math.cos(ang), math.sin(ang)
            front_b = max(0.0, -sa)
            p0 = Vector((ca * 0.11, -0.08 + sa * 0.10, 0.56))
            p2 = Vector((ca * (0.28 + 0.03 * front_b), -0.10 + sa * 0.24, 0.34 - 0.04 * front_b))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, -0.012, 0.01))
            _bolt_feather(p0, p1, p2, 0.082, 0.074, 0.024, "zap_black_hi", "zap_black", Vector((0, 0, 1)))

        # Upper bold 12-point jagged golden sunburst electric collar ruff hugging shoulders & chest
        for i in range(12):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 12
            ca, sa = math.cos(ang), math.sin(ang)
            is_long = (i % 2 == 0)
            front_b = max(0.0, -sa)
            r_out = (0.33 if is_long else 0.27) + 0.03 * front_b
            p0 = Vector((ca * 0.11, -0.08 + sa * 0.10, 0.63))
            p2 = Vector((ca * r_out, -0.10 + sa * (r_out * 0.78), (0.45 if is_long else 0.40) - 0.04 * front_b))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, -0.018, 0.022))
            _bolt_feather(
                p0,
                p1,
                p2,
                0.092 if is_long else 0.076,
                0.084 if is_long else 0.068,
                0.024,
                "zap_hi" if is_long else "zap_gold",
                "zap_shade",
                Vector((0.0, 0.0, 1.0)),
            )

    # MASSIVE WIDE SOARING MULTI-LAYERED JAGGED ELECTRIC-BOLT WINGS (3 overlapping tiers!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.18 * side, 0.0, 0.60), 0.086, 0.082, 0.080, "zap_gold", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.18 * side, 0.0, 0.60))
        el = Vector((0.50 * side, 0.04, 0.78))
        wr = Vector((0.88 * side, 0.10, 0.94))
        tp = Vector((1.28 * side, 0.18, 1.10))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.072, 0.070, 0.068, "zap_gold", segs=8, rings=5)
            L.catmull_tube(
                body,
                [sh, el, wr, tp],
                [(0.068, 0.056), (0.056, 0.046), (0.046, 0.036), (0.024, 0.020)],
                segs=8,
                samples=3,
                pal_fn="zap_gold",
                cap_start="zap_gold",
                cap_end="zap_hi",
            )
            spar = core.catmull([sh, el, wr, tp], samples=5)

            # Tier 1 (Lower/Rear JET-BLACK jagged electric-bolt flight blades — sharp long tips!)
            black_bolts = (
                (0.10, 0.24, 0.14, -0.44, 0.185),
                (0.22, 0.34, 0.18, -0.40, 0.195),
                (0.34, 0.44, 0.20, -0.34, 0.200),
                (0.46, 0.52, 0.22, -0.24, 0.202),
                (0.58, 0.60, 0.22, -0.12, 0.198),
                (0.70, 0.66, 0.22, 0.02, 0.190),
                (0.82, 0.66, 0.19, 0.14, 0.175),
                (0.94, 0.58, 0.15, 0.26, 0.148),
            )
            for t_u, dx_f, dy_f, dz_f, w_b in black_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, 0.020, -0.016))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.48) + Vector((0.0, 0.022, -0.020))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.92, 0.028, "zap_black_hi", "zap_black", Vector((0.0, -1.0, 0.25)))

            # Tier 2 (Main BRIGHT GOLDEN-YELLOW jagged electric-bolt wing blades layered cleanly in front!)
            gold_bolts = (
                (0.08, 0.19, 0.09, -0.34, 0.175, "zap_gold"),
                (0.20, 0.28, 0.12, -0.28, 0.185, "zap_hi"),
                (0.32, 0.36, 0.14, -0.22, 0.190, "zap_gold"),
                (0.44, 0.44, 0.15, -0.13, 0.192, "zap_hi"),
                (0.56, 0.52, 0.15, -0.02, 0.188, "zap_gold"),
                (0.68, 0.57, 0.15, 0.10, 0.180, "zap_hi"),
                (0.80, 0.56, 0.13, 0.21, 0.165, "zap_gold"),
                (0.93, 0.48, 0.10, 0.30, 0.138, "zap_hi"),
            )
            for t_u, dx_f, dy_f, dz_f, w_b, pal_w in gold_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.004, 0.004))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.48) + Vector((0.0, -0.016, 0.014))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.92, 0.028, pal_w, "zap_shade", Vector((0.0, -1.0, 0.25)))

            # Tier 3 (Upper leading-edge jagged shoulder & covert lightning spikes!)
            covert_bolts = (
                (0.14, 0.15, 0.06, -0.06, 0.115, "zap_hi"),
                (0.28, 0.20, 0.08, -0.02, 0.122, "zap_gold"),
                (0.42, 0.23, 0.09, 0.04, 0.125, "zap_hi"),
                (0.56, 0.25, 0.09, 0.10, 0.122, "zap_gold"),
                (0.70, 0.24, 0.08, 0.16, 0.115, "zap_hi"),
                (0.84, 0.21, 0.07, 0.21, 0.102, "zap_gold"),
            )
            for t_u, dx_f, dy_f, dz_f, w_b, pal_c in covert_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.014, 0.016))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.50) + Vector((0.0, -0.012, 0.020))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.88, 0.024, pal_c, "zap_gold", Vector((0.0, -0.90, 0.44)))

            # Swept-outward diagonal jagged upper-wing shoulder & wrist lightning spurs
            for t_u, dx_s, dy_s, dz_s in ((0.36, 0.24, -0.04, 0.18), (0.68, 0.28, -0.02, 0.20)):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                tip = b + Vector((dx_s * side, dy_s, dz_s))
                mid = b.lerp(tip, 0.50) + Vector((0.02 * side, -0.02, 0.02))
                _bolt_feather(b, mid, tip, 0.098, 0.086, 0.024, "zap_hi", "zap_gold", Vector((0.0, -1.0, 0.2)))

    # Muscular feathered golden thighs, sturdy amber shins & fierce gripped raptor talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.0, hip_z + 0.01), 0.092, 0.092, 0.086, "zap_gold", segs=10, rings=5)
        body.tag = tag
        body.sphere((0.132 * side, -0.01, hip_z - 0.04), 0.072, 0.076, 0.070, "zap_shade", segs=8, rings=5)
        L.biped_leg(body, side, tag, 0.128, hip_z, 0.062, 0.036, "zap_beak", "zap_beak", pal_claw="zap_claw", claw_count=3, foot_size=(0.124, 0.172, 0.052))

    # Spiked dual-layered golden & jet-black lightning tail fan!
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.16, 0.33), 0.082, 0.074, 0.068, "zap_gold", segs=8, rings=4)
        # Lower/outer jet-black lightning tail blades
        for ang_deg, len_t, z_off, w_t in (
            (-44, 0.52, 0.02, 0.128),
            (-22, 0.62, -0.02, 0.138),
            (0, 0.65, -0.03, 0.142),
            (22, 0.62, -0.02, 0.138),
            (44, 0.52, 0.02, 0.128),
        ):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.05, 0.16, 0.32))
            p2 = Vector((math.sin(a) * 0.38, 0.16 + math.cos(a) * len_t, 0.36 + z_off))
            p1 = p0.lerp(p2, 0.5)
            _bolt_feather(p0, p1, p2, w_t, w_t * 0.90, 0.026, "zap_black_hi", "zap_black", Vector((0.0, 0.3, 0.95)))
        # Upper bright golden-yellow lightning tail blades
        for ang_deg, len_t, z_off, w_t, pal_t in (
            (-32, 0.54, 0.10, 0.128, "zap_gold"),
            (-12, 0.62, 0.14, 0.136, "zap_hi"),
            (12, 0.62, 0.14, 0.136, "zap_hi"),
            (32, 0.54, 0.10, 0.128, "zap_gold"),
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
        ("Arm.L", "Body", (0.18, 0.0, 0.60), (1.02, 0.14, 0.94)),
        ("Arm.R", "Body", (-0.18, 0.0, 0.60), (-1.02, 0.14, 0.94)),
        ("Leg.L", "Root", (0.128, 0.0, hip_z), (0.128, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.128, 0.0, hip_z), (-0.128, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_moltresjoe_ob(spec: dict):
    """Majestic blazing high-detail Gen-1 Moltres legendary fire-phoenix:
    sleek golden-ochre swan-like bird body & graceful curved neck, crisp hooked beak below Joe's chin,
    flowing sculpted crimson-orange-gold fiery head crest sweeping smoothly back from crown,
    wide sweeping arched wings draped in lush multi-layered sculpted flame-plume feathers
    solidly seated into golden wing-arms (zero floating flame pieces!), dramatic long streaming
    blazing phoenix flame tail, and sturdy tawny talons.
    """
    head_c = (0.0, -0.14, 0.85)
    head_r = (0.146, 0.140, 0.126)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "mol_crimson": "#d93216",
            "mol_orange": "#f2641e",
            "mol_yellow": "#fde047",
            "mol_gold_hi": "#fad958",
            "mol_beak": "#d97b24",
            "mol_beak_dk": "#964a12",
            "mol_claw": "#5c2810",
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
    L._register_fx("flame", "Tail", (0.0, 0.14, 0.31), (0.0, 0.72, 0.54))

    # Flowing sculpted crimson-orange-gold fiery head crest sweeping smoothly back from crown
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.68
    with L.mat_slot(body, "emissive"):
        crest_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.54))
        body.sphere(crest_root, 0.072, 0.074, 0.058, "mol_crimson", segs=10, rings=5)

        def _flame_crest_tongue(pts_ctrl: list[tuple[float, float, float]], w_max: float, th: float, p_top: str, p_bot: str, up_h: Vector):
            pts = core.catmull([Vector(p) for p in pts_ctrl], samples=2)
            m = len(pts)
            rings = []
            for i, p in enumerate(pts):
                u = i / max(1, m - 1)
                tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
                u_v, v_v = core.ortho_frame(tan, up_h)
                env = (0.45 + 0.68 * math.sin(math.pi * (u ** 0.72))) * (1.0 - 0.88 * (u ** 2.1))
                hw = max(0.004, w_max * env * 0.5)
                ht = max(0.003, th * (1.0 - 0.72 * u) * 0.5)
                rings.append([
                    p + u_v * hw,
                    p + u_v * (hw * 0.38) + v_v * (ht * 0.80),
                    p + v_v * ht,
                    p - u_v * (hw * 0.38) + v_v * (ht * 0.80),
                    p - u_v * hw,
                    p - u_v * (hw * 0.38) - v_v * (ht * 0.65),
                    p - v_v * (ht * 0.78),
                    p + u_v * (hw * 0.38) - v_v * (ht * 0.65),
                ])
            vr = body.loft(rings, lambda k, idx: "mol_yellow" if k >= m - 3 else (p_top if idx <= 4 else p_bot), cap_start=p_bot)
            tan_end = (pts[-1] - pts[-2]).normalized()
            body.fan(vr[-1], Vector(pts_ctrl[-1]) + tan_end * 0.012, "mol_yellow")

        # Main sweeping undulating fiery crest plumes curling gracefully back from brow/crown
        _flame_crest_tongue(
            [
                (0.0, head_c[1] - 0.01, hz - 0.02),
                (0.0, head_c[1] + 0.08, hz + 0.15),
                (0.0, head_c[1] + 0.24, hz + 0.29),
                (0.0, head_c[1] + 0.42, hz + 0.36),
                (0.0, head_c[1] + 0.56, hz + 0.29),
            ],
            0.095,
            0.036,
            "mol_crimson",
            "mol_orange",
            Vector((0.0, -1.0, 0.35)),
        )
        for side in (1, -1):
            _flame_crest_tongue(
                [
                    (0.020 * side, head_c[1] + 0.00, hz - 0.02),
                    (0.062 * side, head_c[1] + 0.10, hz + 0.12),
                    (0.112 * side, head_c[1] + 0.24, hz + 0.23),
                    (0.142 * side, head_c[1] + 0.40, hz + 0.27),
                ],
                0.086,
                0.030,
                "mol_orange",
                "mol_crimson",
                Vector((0.20 * side, -1.0, 0.35)),
            )
            _flame_crest_tongue(
                [
                    (0.032 * side, head_c[1] + 0.02, hz - 0.03),
                    (0.088 * side, head_c[1] + 0.12, hz + 0.08),
                    (0.155 * side, head_c[1] + 0.26, hz + 0.14),
                    (0.195 * side, head_c[1] + 0.38, hz + 0.12),
                ],
                0.072,
                0.026,
                "mol_crimson",
                "mol_orange",
                Vector((0.35 * side, -1.0, 0.35)),
            )
        # Inner bright golden flame core nestled in the crest crown
        L.curved_blade(
            body,
            crest_root + Vector((0.0, 0.0, 0.01)),
            Vector((0.0, head_c[1] + 0.12, hz + 0.14)),
            Vector((0.0, head_c[1] + 0.26, hz + 0.24)),
            0.068,
            0.072,
            0.028,
            "mol_yellow",
            "mol_orange",
            up_hint=Vector((0.0, -1.0, 0.35)),
        )

    # Crisp hooked tawny beak cleanly below Joe's chin
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        b_base = Vector((hx, hy - ry_h * 0.72, hz_b - rz_h * 0.56))
        b_mid = Vector((hx, hy - ry_h * 0.92 - 0.078, hz_b - rz_h * 0.58 - 0.010))
        b_tip = Vector((hx, hy - ry_h * 0.94 - 0.135, hz_b - rz_h * 0.60 - 0.040))
        L.curved_blade(body, b_base, b_mid, b_tip, 0.052, 0.036, 0.030, "mol_beak", "mol_beak_dk", up_hint=Vector((0, 0, 1)))

    # Sleek golden-ochre swan-like bird body & graceful curved S-neck
    body.tag = "body"
    hip_z, top_z = 0.29, 0.66
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.118, 0.110, 0.128),
            (hip_z + 0.12, 0.01, 0.168, 0.156, 0.162),
            (hip_z + 0.26, -0.04, 0.152, 0.142, 0.148),
            (top_z, -0.06, 0.092, 0.088, 0.092),
        ],
        pf=0.92,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, 16) for z in torso.z], "main", cap_start="main", cap_end="main")
        # Graceful curved swan-like neck sweeping up and forward into head_c
        neck_ctrl = [
            (0.0, -0.05, top_z - 0.03),
            (0.0, -0.03, top_z + 0.07),
            (0.0, -0.07, head_c[2] - head_r[2] * 0.62),
            (0.0, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.35),
        ]
        L.catmull_tube(
            body,
            neck_ctrl,
            [(0.090, 0.084), (0.076, 0.072), (0.072, 0.068), (0.076, 0.072)],
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "mol_gold_hi" if i in (0, 1, 11) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )

    # Wide sweeping arched wings draped in lush multi-layered sculpted flame-plume feathers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.14 * side, 0.0, 0.59))
        body.sphere(sh, 0.068, 0.064, 0.064, "main", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.50 * side, 0.04, 0.78))
        wr = Vector((0.88 * side, 0.10, 0.96))
        tp = Vector((1.28 * side, 0.18, 1.12))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.056, 0.054, 0.052, "main", segs=8, rings=5)
            L.catmull_tube(
                body,
                [sh, el, wr, tp],
                [(0.052, 0.046), (0.044, 0.038), (0.034, 0.028), (0.018, 0.016)],
                segs=8,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="mol_orange",
            )
            spar = core.catmull([sh, el, wr, tp], samples=5)

            # Layer 1 (Upper golden shoulder coverts solidly bridging wing-arm into flame plumes)
            for t_u, f_len, f_back, f_drop, f_w in (
                (0.10, 0.16, 0.10, -0.06, 0.115),
                (0.24, 0.20, 0.12, -0.02, 0.122),
                (0.40, 0.22, 0.13, 0.03, 0.122),
                (0.56, 0.22, 0.12, 0.07, 0.115),
                (0.72, 0.20, 0.10, 0.11, 0.105),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.010, 0.018))
                m = b + Vector((f_len * 0.50 * side, f_back * 0.50, f_drop * 0.50 + 0.03))
                t = b + Vector((f_len * side, f_back, f_drop + 0.05))
                L.curved_blade(body, b, m, t, f_w, f_w * 1.15, 0.024, "mol_gold_hi", "main", up_hint=Vector((0.0, 0.85, 0.52)))

        with L.mat_slot(body, "emissive"):
            # Layer 2 (Broad sweeping crimson-to-orange outer flame-plumes with staggered flame curls!)
            outer_flames = (
                (0.08, 0.22, 0.20, -0.32, 0.170, 0.10),
                (0.18, 0.32, 0.24, -0.22, 0.188, 0.14),
                (0.28, 0.38, 0.28, -0.18, 0.195, 0.09),
                (0.38, 0.48, 0.30, -0.06, 0.202, 0.18),
                (0.48, 0.50, 0.30, -0.02, 0.195, 0.11),
                (0.58, 0.58, 0.30, 0.12, 0.196, 0.19),
                (0.68, 0.56, 0.28, 0.14, 0.182, 0.12),
                (0.78, 0.60, 0.26, 0.26, 0.172, 0.18),
                (0.88, 0.52, 0.22, 0.28, 0.150, 0.11),
                (0.97, 0.46, 0.18, 0.38, 0.126, 0.12),
            )
            for t_u, f_len, f_back, f_drop, f_w, curl_z in outer_flames:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                m = b + Vector((f_len * 0.52 * side, f_back * 0.52, f_drop * 0.42 + curl_z * 0.45))
                t = b + Vector((f_len * side, f_back, f_drop + curl_z))
                L.curved_blade(body, b, m, t, f_w * 1.12, f_w * 1.32, 0.032, "mol_crimson", "mol_orange", up_hint=Vector((0.0, 0.88, 0.42)))

            # Layer 3 (Dynamic leaping orange-to-yellow flame tongues surging above the wing spar!)
            inner_flames = (
                (0.14, 0.12, 0.10, 0.24, 0.120, 0.04),
                (0.26, 0.18, 0.12, 0.34, 0.135, -0.02),
                (0.40, 0.16, 0.13, 0.26, 0.130, 0.05),
                (0.54, 0.24, 0.14, 0.40, 0.145, -0.03),
                (0.68, 0.18, 0.12, 0.28, 0.128, 0.04),
                (0.82, 0.22, 0.11, 0.36, 0.126, -0.02),
                (0.93, 0.16, 0.09, 0.26, 0.102, 0.03),
            )
            for t_u, f_len, f_back, f_up, f_w, sway in inner_flames:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.008, 0.012))
                m = b + Vector(((f_len * 0.42 + sway) * side, f_back * 0.42, f_up * 0.56))
                t = b + Vector((f_len * side, f_back, f_up))
                L.curved_blade(body, b, m, t, f_w, f_w * 1.18, 0.028, "mol_yellow", "mol_orange", up_hint=Vector((0.0, -0.82, 0.56)))

    # Sturdy tawny talons grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.105 * side, 0.0, hip_z), 0.068, 0.068, 0.066, "main", segs=8, rings=5)
        L.biped_leg(body, side, tag, 0.105, hip_z, 0.048, 0.028, "mol_beak", "mol_beak", pal_claw="mol_claw", claw_count=3, foot_size=(0.098, 0.140, 0.044))

    # Dramatic long streaming blazing phoenix flame tail
    body.tag = "tail"
    with L.mat_slot(body, "emissive"):
        body.sphere((0.0, 0.13, 0.31), 0.078, 0.074, 0.068, "mol_crimson", segs=8, rings=5)
        tail_plumes = (
            # (dx_tip, dz_mid, dz_tip, len_y, w_f, b_tag, p_top, p_bot)
            (0.0, 0.10, 0.34, 1.06, 0.22, "fx_a", "mol_crimson", "mol_orange"),
            (0.18, 0.12, 0.38, 0.94, 0.19, "fx_b", "mol_crimson", "mol_orange"),
            (-0.18, 0.12, 0.38, 0.94, 0.19, "fx_a", "mol_crimson", "mol_orange"),
            (0.28, 0.04, 0.22, 0.80, 0.17, "tail", "mol_orange", "mol_crimson"),
            (-0.28, 0.04, 0.22, 0.80, 0.17, "tail", "mol_orange", "mol_crimson"),
            (0.09, 0.20, 0.48, 0.78, 0.16, "fx_b", "mol_yellow", "mol_orange"),
            (-0.09, 0.20, 0.48, 0.78, 0.16, "fx_a", "mol_yellow", "mol_orange"),
            (0.0, 0.16, 0.42, 0.68, 0.15, "tail", "mol_yellow", "mol_orange"),
        )
        for dx, dz_m, dz_t, len_y, w_f, b_tag, p_top, p_bot in tail_plumes:
            body.tag = b_tag
            b = Vector((dx * 0.18, 0.13, 0.31))
            m = Vector((dx * 0.68, 0.13 + len_y * 0.50, 0.32 + dz_m))
            t = Vector((dx * 1.15, 0.13 + len_y, 0.34 + dz_t))
            L.curved_blade(body, b, m, t, w_f * 1.10, w_f * 1.35, 0.032, p_top, p_bot, up_hint=Vector((0.45 if dx >= 0 else -0.45, 0.2, 0.85)))

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.31), (0.0, 0.68, 0.50)),
        ("Arm.L", "Body", (0.15, 0.0, 0.59), (0.94, 0.16, 0.94)),
        ("Arm.R", "Body", (-0.15, 0.0, 0.59), (-0.94, 0.16, 0.94)),
        ("Leg.L", "Root", (0.105, 0.0, hip_z), (0.105, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.0, hip_z), (-0.105, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# --------------------------------------------------------------------------------------
# 20-21. DRATINI & DRAGONAIR (#147-#148) — Graceful S-coiled azure serpents + pearls
# --------------------------------------------------------------------------------------
def build_dratinijoe_ob(spec: dict):
    """Adorable plump S-coiled periwinkle baby sea dragon matching Gen-1 Dratini:
    plump graceful ground S-coil with smooth flush symmetric pure-white belly, rounded head
    with tucked white snout & oval brow mark, and swept-back curled feathered cheek wing-fins.
    """
    head_c = (0.0, -0.11, 0.72)
    head_r = (0.168, 0.158, 0.146)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "peri_blue": "#7496e6",
            "peri_dk": "#4b6ec4",
            "belly_cream": "#f6f8fd",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="peri_blue",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _serpent_loft(ctrl_pts, radii, segs: int, samples: int, tag_fn, pal_ring_fn, cap_s: str, cap_e: str):
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r, r, 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            t_up = core.smooth(0.18, 0.45, p.z)
            v_target = Vector((0.0, -0.52 - 0.48 * t_up, -0.85 * (1.0 - t_up))).normalized()
            v_proj = v_target - tan * v_target.dot(tan)
            if v_proj.length < 1e-4:
                v_dir, u_dir = core.ortho_frame(tan, Vector((0, -1, 0)))
            else:
                v_dir = v_proj.normalized()
                u_dir = v_dir.cross(tan).normalized()
            # Start ring at v_dir (index 0 = exact ventral centerline)
            ring = []
            for s_i in range(segs):
                ang = 2.0 * math.pi * s_i / segs
                c_a, s_a = math.cos(ang), math.sin(ang)
                # Slightly flattened ventral curve for flush integrated belly
                r_eff = r.x * (0.94 if c_a > 0.35 else 1.0)
                ring.append(p + v_dir * (r_eff * c_a) + u_dir * (r.x * s_a))
            rings.append(ring)

        vr = []
        prev_tag = body.tag
        for i, ring in enumerate(rings):
            body.tag = tag_fn(i / max(1, m - 1))
            vr.append([body.vert(co) for co in ring])
        body.tag = prev_tag

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            t_k = (k + 0.5) / max(1, m - 1)
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), pal_ring_fn(k, i, t_k, pts[k]))
        body.face(vr[0][::-1], cap_s)
        body.face(vr[-1], cap_e)
        return pts

    def _curled_plume(pts_c, widths, thicks, pal_top: str, pal_bot: str, up_h: Vector):
        pts = core.catmull([Vector(p) for p in pts_c], samples=2)
        ws = core.catmull([Vector((w, 0, 0)) for w in widths], samples=2)
        ts = core.catmull([Vector((th, 0, 0)) for th in thicks], samples=2)
        rings = []
        n_p = len(pts)
        for i, (p, wv, tv) in enumerate(zip(pts, ws, ts)):
            tan = pts[min(i + 1, n_p - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = max(0.003, wv.x * 0.5), max(0.002, tv.x * 0.5)
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.45) + v * (ht * 0.52),
                p + v * (ht * 0.96),
                p - u * (hw * 0.45) + v * (ht * 0.52),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.65),
            ])
        vr = body.loft(rings[:-1], lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, closed=True, cap_start=pal_bot)
        body.fan(vr[-1], pts[-1], pal_top)

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Cute plump rounded white snout nose neatly below Joe's chin (zero face clipping)
        body.sphere(
            (head_c[0], head_c[1] - head_r[1] * 0.64, head_c[2] - head_r[2] * 0.72),
            0.074, 0.056, 0.036, "belly_cream", segs=14, rings=7,
        )
        # Smooth contoured white oval forehead mark nestled flush on forehead above Joe's face
        body.sphere(
            (head_c[0], head_c[1] - head_r[1] * 0.83, head_c[2] + head_r[2] * 0.71),
            0.030, 0.012, 0.030, "belly_cream", segs=12, rings=6,
        )
        # Crisp, sculpted, swept-back curved feathered white cheek wing-fins deeply seated in skull sockets
        for side in (1, -1):
            for p_root, p_m1, p_m2, p_tip, ws in (
                (
                    (0.106 * side, head_c[1] + 0.02, head_c[2] + 0.040),
                    (0.220 * side, head_c[1] + 0.07, head_c[2] + 0.110),
                    (0.325 * side, head_c[1] + 0.14, head_c[2] + 0.195),
                    (0.355 * side, head_c[1] + 0.21, head_c[2] + 0.235),
                    (0.054, 0.088, 0.072, 0.012),
                ),
                (
                    (0.110 * side, head_c[1] + 0.02, head_c[2] - 0.006),
                    (0.215 * side, head_c[1] + 0.06, head_c[2] + 0.038),
                    (0.305 * side, head_c[1] + 0.13, head_c[2] + 0.088),
                    (0.330 * side, head_c[1] + 0.19, head_c[2] + 0.110),
                    (0.050, 0.078, 0.062, 0.010),
                ),
                (
                    (0.108 * side, head_c[1] + 0.015, head_c[2] - 0.050),
                    (0.185 * side, head_c[1] + 0.05, head_c[2] - 0.035),
                    (0.245 * side, head_c[1] + 0.10, head_c[2] - 0.012),
                    (0.265 * side, head_c[1] + 0.15, head_c[2] + 0.004),
                    (0.042, 0.060, 0.046, 0.008),
                ),
            ):
                _curled_plume([p_root, p_m1, p_m2, p_tip], list(ws), [0.022, 0.020, 0.014, 0.005], "belly_cream", "belly_cream", Vector((0, 0.92, 0.38)))

    # Plump, graceful sweeping S-coiled sea dragon rising into a centered upright arched neck
    z_c = 0.124
    ctrl = [
        (0.46, 0.40, z_c + 0.095),
        (0.42, 0.14, z_c + 0.004),
        (0.18, -0.04, z_c),
        (-0.18, 0.01, z_c + 0.005),
        (-0.34, 0.28, z_c + 0.045),
        (-0.16, 0.38, 0.255),
        (0.02, 0.24, 0.415),
        (0.02, 0.05, 0.545),
        (0.00, -0.06, 0.650),
    ]
    rads = [0.022, 0.074, 0.118, 0.136, 0.134, 0.124, 0.110, 0.096, 0.086]

    segs = 24
    belly_wide = core.ring_front_set(segs, 4)
    belly_mid = core.ring_front_set(segs, 3)
    belly_tip = core.ring_front_set(segs, 2)

    def _drat_ring_pal(_k, i: int, t_k: float, pt: Vector) -> str:
        # Keep uniform L/R symmetric belly_wide across entire front coil and neck; taper only past outer side tail
        if t_k < 0.04:
            return "peri_blue"
        if pt.x > 0.30 and pt.y > 0.06:
            bset = belly_tip if t_k < 0.10 else belly_mid
        else:
            bset = belly_wide
        return "belly_cream" if i in bset else "peri_blue"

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
        ("Root", None, (0.0, 0.16, z_c), (0.0, 0.16, 0.26)),
        ("Body", "Root", p_seam, (0.0, -0.06, 0.65)),
        ("Head", "Body", (0.0, -0.06, 0.65), (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.02, 0.46), (0.24, -0.02, 0.44)),
        ("Arm.R", "Body", (-0.14, 0.02, 0.46), (-0.24, -0.02, 0.44)),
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
    """Regal, ethereal S-coiled sky-azure celestial serpent matching Gen-1 Dragonair:
    broad sweeping coiled base & centered swan-neck with smooth pure-white belly, ivory horn,
    sweeping curled angel-wing ears, and 3 gleaming faceted cobalt-sapphire crystal orbs.
    """
    head_c = (0.0, -0.125, 1.005)
    head_r = (0.152, 0.146, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "azure_sky": "#5694e8",
            "azure_deep": "#2c64b8",
            "belly_ivory": "#f6f8fe",
            "ivory_horn": "#faf6ea",
            "sapphire": "#2066e6",
            "sapphire_hi": "#5ca6ff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="azure_sky",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _serpent_loft(ctrl_pts, radii, segs: int, samples: int, tag_fn, pal_ring_fn, cap_s: str, cap_e: str):
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r, r, 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            t_up = core.smooth(0.20, 0.50, p.z)
            v_target = Vector((0.0, -0.52 - 0.48 * t_up, -0.85 * (1.0 - t_up))).normalized()
            v_proj = v_target - tan * v_target.dot(tan)
            if v_proj.length < 1e-4:
                v_dir, u_dir = core.ortho_frame(tan, Vector((0, -1, 0)))
            else:
                v_dir = v_proj.normalized()
                u_dir = v_dir.cross(tan).normalized()
            ring = []
            for s_i in range(segs):
                ang = 2.0 * math.pi * s_i / segs
                c_a, s_a = math.cos(ang), math.sin(ang)
                r_eff = r.x * (0.94 if c_a > 0.35 else 1.0)
                ring.append(p + v_dir * (r_eff * c_a) + u_dir * (r.x * s_a))
            rings.append(ring)

        vr = []
        prev_tag = body.tag
        for i, ring in enumerate(rings):
            body.tag = tag_fn(i / max(1, m - 1))
            vr.append([body.vert(co) for co in ring])
        body.tag = prev_tag

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            t_k = (k + 0.5) / max(1, m - 1)
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), pal_ring_fn(k, i, t_k, pts[k]))
        body.face(vr[0][::-1], cap_s)
        body.face(vr[-1], cap_e)
        return pts

    def _angel_plume(pts_c, widths, thicks, pal_top: str, pal_bot: str, up_h: Vector):
        pts = core.catmull([Vector(p) for p in pts_c], samples=2)
        ws = core.catmull([Vector((w, 0, 0)) for w in widths], samples=2)
        ts = core.catmull([Vector((th, 0, 0)) for th in thicks], samples=2)
        rings = []
        n_p = len(pts)
        for i, (p, wv, tv) in enumerate(zip(pts, ws, ts)):
            tan = pts[min(i + 1, n_p - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = max(0.003, wv.x * 0.5), max(0.002, tv.x * 0.5)
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.45) + v * (ht * 0.52),
                p + v * (ht * 0.96),
                p - u * (hw * 0.45) + v * (ht * 0.52),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.65),
            ])
        vr = body.loft(rings[:-1], lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, closed=True, cap_start=pal_bot)
        body.fan(vr[-1], pts[-1], pal_top)

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Refined sleek white muzzle/snout cushion cleanly tucked under Joe's chin
        body.sphere(
            (head_c[0], head_c[1] - head_r[1] * 0.60, head_c[2] - head_r[2] * 0.74),
            0.064, 0.048, 0.030, "belly_ivory", segs=14, rings=7,
        )

    # Delicate ivory-white conical forehead horn seated cleanly atop the crown (well above Joe's face!)
    with L.mat_slot(body, "gloss"):
        horn_ctrl = [
            Vector((head_c[0], head_c[1] - 0.025, head_c[2] + head_r[2] * 0.66)),
            Vector((head_c[0], head_c[1] - 0.055, head_c[2] + head_r[2] * 0.98)),
            Vector((head_c[0], head_c[1] - 0.105, head_c[2] + head_r[2] + 0.085)),
            Vector((head_c[0], head_c[1] - 0.138, head_c[2] + head_r[2] + 0.185)),
        ]
        horn_pts = core.catmull(horn_ctrl, samples=2)
        horn_rads = [0.030, 0.026, 0.021, 0.016, 0.011, 0.006, 0.002]
        horn_rings = []
        for idx, (hp, hr) in enumerate(zip(horn_pts, horn_rads)):
            tan = horn_pts[min(idx + 1, len(horn_pts) - 1)] - horn_pts[max(idx - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, -1, 0)))
            horn_rings.append(core.axis_ring(hp, u, v, hr, hr, 10))
        vr_h = body.loft(horn_rings[:-1], "ivory_horn", closed=True, cap_start="ivory_horn")
        body.fan(vr_h[-1], horn_pts[-1], "ivory_horn")

    # Sweeping, lush, curled feathered white angel-wing ears fanning gracefully backward from temples
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            for p_root, p_m1, p_m2, p_tip, ws in (
                (
                    (0.100 * side, head_c[1] + 0.02, head_c[2] + 0.058),
                    (0.235 * side, head_c[1] + 0.09, head_c[2] + 0.185),
                    (0.390 * side, head_c[1] + 0.19, head_c[2] + 0.305),
                    (0.425 * side, head_c[1] + 0.28, head_c[2] + 0.355),
                    (0.054, 0.094, 0.074, 0.012),
                ),
                (
                    (0.104 * side, head_c[1] + 0.02, head_c[2] + 0.012),
                    (0.225 * side, head_c[1] + 0.08, head_c[2] + 0.100),
                    (0.360 * side, head_c[1] + 0.17, head_c[2] + 0.175),
                    (0.395 * side, head_c[1] + 0.25, head_c[2] + 0.205),
                    (0.050, 0.084, 0.066, 0.010),
                ),
                (
                    (0.102 * side, head_c[1] + 0.015, head_c[2] - 0.032),
                    (0.200 * side, head_c[1] + 0.06, head_c[2] + 0.022),
                    (0.295 * side, head_c[1] + 0.13, head_c[2] + 0.068),
                    (0.320 * side, head_c[1] + 0.19, head_c[2] + 0.080),
                    (0.044, 0.068, 0.052, 0.008),
                ),
                (
                    (0.096 * side, head_c[1] + 0.012, head_c[2] - 0.068),
                    (0.170 * side, head_c[1] + 0.045, head_c[2] - 0.052),
                    (0.225 * side, head_c[1] + 0.10, head_c[2] - 0.030),
                    (0.245 * side, head_c[1] + 0.15, head_c[2] - 0.018),
                    (0.036, 0.052, 0.038, 0.006),
                ),
            ):
                _angel_plume([p_root, p_m1, p_m2, p_tip], list(ws), [0.020, 0.018, 0.012, 0.005], "belly_ivory", "belly_ivory", Vector((0, 0.90, 0.42)))

    # Majestic sinuous coiled sky-azure celestial serpent body
    z_c = 0.114
    ctrl = [
        (0.47, 0.36, 0.64),
        (0.51, 0.33, 0.48),
        (0.47, 0.25, 0.25),
        (0.28, 0.07, z_c),
        (-0.04, -0.04, z_c),
        (-0.34, 0.14, z_c + 0.022),
        (-0.28, 0.42, 0.215),
        (-0.05, 0.42, 0.450),
        (0.00, 0.22, 0.665),
        (0.00, 0.02, 0.845),
        (0.00, -0.09, 0.945),
    ]
    rads = [0.014, 0.032, 0.064, 0.104, 0.126, 0.126, 0.116, 0.104, 0.092, 0.080, 0.072]

    segs = 24
    belly_wide = core.ring_front_set(segs, 4)
    belly_mid = core.ring_front_set(segs, 3)

    def _dair_ring_pal(_k, i: int, t_k: float, pt: Vector) -> str:
        # Keep the upturned tapered tail tip pure azure so the twin sapphire orbs pop cleanly; uniform front coil
        if t_k < 0.22 or (pt.x > 0.34 and pt.z > 0.18):
            return "azure_sky"
        bset = belly_mid if (pt.x > 0.28 and pt.y > 0.02) else belly_wide
        return "belly_ivory" if i in bset else "azure_sky"

    pts = _serpent_loft(
        ctrl,
        rads,
        segs=segs,
        samples=4,
        tag_fn=lambda t: "tail" if t < 0.38 else "body",
        pal_ring_fn=_dair_ring_pal,
        cap_s="azure_sky",
        cap_e="azure_sky",
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.38)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.22, b_lo="Tail", b_hi="Body")

    # 3 gleaming multi-faceted cobalt-sapphire crystal orbs
    with L.mat_slot(body, "gloss"):
        body.tag = "body"
        # 1. Prominent sapphire orb seated cleanly into a sculpted azure neck collar beneath the throat
        collar_c = Vector((0.0, -0.052, 0.835))
        orb_c = Vector((0.0, -0.094, 0.832))
        col_rings = [
            core.axis_ring(collar_c + Vector((0, 0.025, 0.028)), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.084, 0.076, 14),
            core.axis_ring(collar_c, Vector((1, 0, 0)), Vector((0, -1, 0)), 0.094, 0.086, 14),
            core.axis_ring(collar_c - Vector((0, -0.020, 0.028)), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.084, 0.076, 14),
        ]
        body.loft(col_rings, "azure_deep", closed=True, cap_start="azure_deep", cap_end="azure_deep")
        # Recessed bezel socket behind the proud gleaming sapphire orb
        body.sphere((0.0, -0.062, 0.832), 0.068, 0.064, 0.068, "azure_deep", segs=12, rings=6)
        body.sphere(orb_c, 0.080, 0.076, 0.080, "sapphire", segs=14, rings=8)

        # 2. Twin smaller gleaming cobalt-sapphire crystal orbs solidly threaded onto the upturned tapered tail tip
        body.tag = "tail"
        for idx_o, orb_r in ((3, 0.054), (6, 0.066)):
            op = pts[min(len(pts) - 1, idx_o)]
            body.sphere(op, orb_r * 1.04, orb_r * 1.04, orb_r * 0.62, "azure_deep", segs=12, rings=5)
            body.sphere(op, orb_r, orb_r, orb_r, "sapphire", segs=12, rings=7)

    bones = [
        ("Root", None, (0.0, 0.16, z_c), (0.0, 0.16, 0.28)),
        ("Body", "Root", p_seam, (0.0, -0.09, 0.945)),
        ("Head", "Body", (0.0, -0.09, 0.945), (head_c[0], head_c[1], head_c[2] + head_r[2])),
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
    """Ethereal, graceful, jewel-faceted pastel-pink Gen-1 Mew:
    delicate rounded cheeks & alert pointed triangular ears deeply seated in skull,
    sleek hovering S-arch feline torso, dainty 3-fingered chest forepaws,
    gracefully arched oversized oval pink hind-feet in mid-air flight, and
    a long sweeping S-looped slender pink tail terminating in a plump tapered oval paddle tip.
    """
    head_c = (0.0, -0.15, 0.72)
    head_r = (0.168, 0.152, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#f7acc6",
            "pink_mid": "#f9c6d8",
            "pink_hi": "#fde4ee",
            "pink_dk": "#d880a0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="pink",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _mew_ear(side: int):
        # Alert pointed triangular kitten ear deeply seated inside upper-side skull
        pts_e = [
            Vector((0.068 * side, head_c[1] + 0.015, head_c[2] + 0.042)),
            Vector((0.104 * side, head_c[1] + 0.022, head_c[2] + head_r[2] * 0.72)),
            Vector((0.138 * side, head_c[1] + 0.028, head_c[2] + head_r[2] * 0.86 + 0.036)),
            Vector((0.162 * side, head_c[1] + 0.034, head_c[2] + head_r[2] * 0.90 + 0.072)),
            Vector((0.175 * side, head_c[1] + 0.038, head_c[2] + head_r[2] * 0.92 + 0.098)),
        ]
        ws = [0.056, 0.052, 0.038, 0.020, 0.006]
        ths = [0.030, 0.026, 0.019, 0.011, 0.004]
        rings = []
        up_h = Vector((0.0, -1.0, 0.25))
        for k_e, p_e in enumerate(pts_e[:-1]):
            tan = pts_e[min(k_e + 1, len(pts_e) - 1)] - pts_e[max(k_e - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = ws[k_e], ths[k_e]
            rings.append([
                p_e + u * hw,
                p_e + u * (hw * 0.50) + v * (ht * 0.35),
                p_e - u * (hw * 0.50) + v * (ht * 0.35),
                p_e - u * hw,
                p_e - u * (hw * 0.45) - v * ht,
                p_e + u * (hw * 0.45) - v * ht,
            ])

        def _ear_pal(_k, idx_f):
            if _k >= 1 and idx_f in (1,):
                return "pink_dk"
            if idx_f in (0, 2):
                return "pink_mid"
            return "pink"

        vr = body.loft(rings, _ear_pal, closed=True, cap_start="pink")
        body.fan(vr[-1], pts_e[-1], "pink")

    def _mew_hind_paw(side: int):
        # Gracefully arched oversized oval pink hind-foot poised in mid-air flight
        heel = Vector((0.146 * side, -0.018, 0.158))
        arch_mid = Vector((0.148 * side, -0.118, 0.108))
        toe_tip = Vector((0.148 * side, -0.232, 0.042))
        ctrl_p = arch_mid * 2.0 - (heel + toe_tip) * 0.5
        stations = [
            (0.00, 0.036, 0.030),
            (0.20, 0.056, 0.038),
            (0.45, 0.078, 0.044),
            (0.70, 0.088, 0.042),
            (0.88, 0.070, 0.032),
            (0.98, 0.038, 0.018),
        ]
        S = Vector((side, 0.0, 0.0))
        n_seg = 14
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
                rz_local = rz_p * (0.72 if math.sin(a) < 0 else 1.14)
                ring.append(p_p + S * (rx_p * math.cos(a)) + U * (rz_local * math.sin(a)))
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

    # --- Delicate rounded baby-feline cheeks & alert pointed triangular pink ears ---
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere(
                (0.088 * side, head_c[1] - 0.022, head_c[2] - 0.042),
                0.058,
                0.056,
                0.046,
                "pink",
                segs=10,
                rings=6,
            )
            _mew_ear(side)

    # --- Sleek hovering baby-feline S-arch torso ---
    body.tag = "body"
    hip_z, top_z = 0.35, 0.62
    mew_sec = core.Sec(
        [
            (hip_z - 0.04, 0.065, 0.132, 0.124, 0.132),
            (hip_z + 0.04, 0.038, 0.168, 0.158, 0.165),
            (hip_z + 0.11, 0.002, 0.150, 0.140, 0.148),
            (hip_z + 0.18, -0.042, 0.126, 0.118, 0.124),
            (top_z - 0.04, -0.082, 0.104, 0.098, 0.104),
            (top_z, -0.108, 0.088, 0.084, 0.088),
        ],
        pf=0.94,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([mew_sec.ring(z, 20) for z in mew_sec.z], "pink", closed=True, cap_start="pink", cap_end="pink")
        L.neck_bridge(body, (0.0, -0.098, top_z - 0.02), 0.086, 0.080, head_c, (1, 1, 1), "pink", segs=14, head_r=head_r)

    # --- Dainty tucked 3-fingered forepaws held gently near chest ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.096 * side, -0.068, 0.545))
        body.sphere(sh, 0.040, 0.038, 0.038, "pink", segs=9, rings=5)
        body.tag = tag
        el = Vector((0.142 * side, -0.142, 0.486))
        paw = Vector((0.084 * side, -0.214, 0.478))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh, el, paw],
                [(0.034, 0.032), (0.028, 0.026), (0.025, 0.023)],
                segs=10,
                samples=3,
                pal_fn="pink",
                cap_start="pink",
                cap_end="pink",
            )
            body.sphere(paw, 0.027, 0.030, 0.022, "pink_mid", segs=8, rings=5)
            fwd_p = (paw - el).normalized()
            in_p = Vector((-0.85 * side, -0.45, -0.15)).normalized()
            up_p = fwd_p.cross(in_p).normalized()
            for j_f in (-1, 0, 1):
                d_f = (fwd_p * 0.65 + in_p * (0.45 + 0.18 * j_f) + up_p * (0.20 * j_f)).normalized()
                f0 = paw + d_f * 0.014
                f1 = paw + d_f * 0.038
                L.catmull_tube(
                    body,
                    [f0, f1],
                    [(0.010, 0.009), (0.006, 0.005)],
                    segs=6,
                    samples=1,
                    pal_fn="pink_hi",
                    cap_start="pink_mid",
                    cap_end="pink_hi",
                    up_hint=up_p,
                )

    # --- Plump rounded Mew thighs & gracefully arched oversized oval pink hind-feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, 0.038, 0.368), 0.100, 0.104, 0.108, "pink", segs=12, rings=7)
        body.tag = tag
        with L.mat_slot(body, "matte"):
            body.sphere((0.128 * side, 0.038, 0.365), 0.104, 0.108, 0.114, "pink", segs=14, rings=8)
            L.catmull_tube(
                body,
                [
                    (0.130 * side, 0.036, 0.345),
                    (0.168 * side, -0.024, 0.235),
                    (0.148 * side, -0.015, 0.148),
                ],
                [(0.068, 0.066), (0.044, 0.044), (0.040, 0.038)],
                segs=12,
                samples=3,
                pal_fn="pink",
                cap_start="pink",
                cap_end="pink",
            )
            _mew_hind_paw(side)

    # --- Long, sweeping S-looped slender pink tail terminating in a plump tapered oval paddle tip ---
    body.tag = "tail"
    t_ctrl = [
        Vector((0.00, 0.14, 0.35)),
        Vector((0.15, 0.38, 0.24)),
        Vector((0.31, 0.56, 0.45)),
        Vector((0.23, 0.48, 0.80)),
        Vector((0.02, 0.30, 1.02)),
        Vector((-0.18, 0.14, 1.06)),
        Vector((-0.28, -0.01, 0.98)),
    ]
    with L.mat_slot(body, "matte"):
        pts_t, tans_t = L.catmull_tube(
            body,
            t_ctrl,
            [
                (0.036, 0.036),
                (0.023, 0.023),
                (0.018, 0.018),
                (0.017, 0.017),
                (0.018, 0.018),
                (0.020, 0.019),
                (0.023, 0.020),
            ],
            segs=12,
            samples=4,
            pal_fn="pink",
            cap_start="pink",
            cap_end=None,
        )
        # Seamless plump tapered oval paddle tip continuing along the final tail tangent
        p_neck = pts_t[-1]
        t_dir = tans_t[-1].normalized()
        u_p, v_p = core.ortho_frame(t_dir, Vector((0.0, 0.0, 1.0)))
        paddle_prof = [
            (-0.010, 0.023, 0.020, "pink"),
            (0.018, 0.036, 0.026, "pink_mid"),
            (0.058, 0.058, 0.033, "pink_mid"),
            (0.104, 0.064, 0.035, "pink_hi"),
            (0.148, 0.048, 0.028, "pink_hi"),
            (0.176, 0.024, 0.016, "pink_hi"),
        ]
        pad_rings = []
        for dist, rx_p, rz_p, _pal_p in paddle_prof:
            pad_rings.append(core.axis_ring(p_neck + t_dir * dist, u_p, v_p, rx_p, rz_p, 12))
        vr_pad = body.loft(
            pad_rings,
            lambda k_p, _i: paddle_prof[min(k_p + 1, len(paddle_prof) - 1)][3],
            closed=True,
            cap_start="pink",
        )
        body.fan(vr_pad[-1], p_neck + t_dir * 0.184, "pink_hi")

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.35), (0.16, 0.46, 0.84)),
        ("Arm.L", "Body", (0.10, -0.07, 0.54), (0.09, -0.22, 0.47)),
        ("Arm.R", "Body", (-0.10, -0.07, 0.54), (-0.09, -0.22, 0.47)),
        ("Leg.L", "Root", (0.13, 0.04, 0.36), (0.15, -0.18, 0.06)),
        ("Leg.R", "Root", (-0.13, 0.04, 0.36), (-0.15, -0.18, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="hover", face_target=head_c)


# --------------------------------------------------------------------------------------
# 22. JYNX (#124) — Flowing blonde hair cascades + crimson pleated opera gown + gold bodice
# --------------------------------------------------------------------------------------
def build_jynxjoe_ob(spec: dict):
    """Operatic Gen-1 Jynxjoe (#124): voluminous crimson-and-white pleated gown with white ruffled hem,
    deep-violet shoulders/bodice with golden-white scalloped breastplate trim, sweeping multi-layered
    platinum-blonde hair waves, expressive purple gloved arms, and glossy red operatic lips below chin.
    """
    head_c = (0.0, -0.06, 0.855)
    head_r = (0.148, 0.140, 0.128)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "plat_hi": "#fff6c8",
            "plat_mid": "#f7e38c",
            "plat_sh": "#dec058",
            "plate_gold": "#f4d248",
            "plate_white": "#fcf9ea",
            "plate_sh": "#d4af37",
            "crimson_dk": "#9e1c2c",
            "crimson_hi": "#ea4b5c",
            "gown_white": "#f8fafc",
            "gown_cream": "#e5ebf4",
            "purple_hi": "#784ea8",
            "violet_dk": "#3e225e",
            "lip_red": "#e11d48",
            "lip_hi": "#fb7185",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="dark",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    body.tag = "head"
    # Glossy red operatic lips cleanly tucked below Joe's chin (strictly below expression band vm=0.80)
    with L.mat_slot(body, "gloss"):
        # Upper Cupid's-bow lip
        u_ctrl = [
            Vector((-0.054, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.082)),
            Vector((-0.022, head_c[1] - head_r[1] * 0.90, head_c[2] - 0.075)),
            Vector((0.000, head_c[1] - head_r[1] * 0.94, head_c[2] - 0.077)),
            Vector((0.022, head_c[1] - head_r[1] * 0.90, head_c[2] - 0.075)),
            Vector((0.054, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.082)),
        ]
        L.catmull_tube(
            body, u_ctrl,
            [(0.006, 0.006), (0.015, 0.014), (0.014, 0.013), (0.015, 0.014), (0.006, 0.006)],
            segs=7, samples=2, pal_fn="lip_hi", cap_start="lip_red", cap_end="lip_red",
        )
        # Plump lower operatic lip
        l_ctrl = [
            Vector((-0.050, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.085)),
            Vector((-0.020, head_c[1] - head_r[1] * 0.92, head_c[2] - 0.094)),
            Vector((0.000, head_c[1] - head_r[1] * 0.96, head_c[2] - 0.096)),
            Vector((0.020, head_c[1] - head_r[1] * 0.92, head_c[2] - 0.094)),
            Vector((0.050, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.085)),
        ]
        L.catmull_tube(
            body, l_ctrl,
            [(0.006, 0.006), (0.017, 0.015), (0.019, 0.016), (0.017, 0.015), (0.006, 0.006)],
            segs=7, samples=2, pal_fn="lip_red", cap_start="lip_red", cap_end="lip_red",
        )

    # Dramatic sweeping multi-layered flowing platinum-blonde hair waves framing the dark-purple hood
    with L.mat_slot(body, "matte"):
        # Soft center-parted crown waves deeply seated in skull (covers top center cleanly!)
        body.sphere((0.0, head_c[1] + 0.032, head_c[2] + head_r[2] * 0.68), 0.155, 0.145, 0.080, "plat_mid", segs=14, rings=6)
        for side in (1, -1):
            body.sphere((0.058 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.70), 0.105, 0.115, 0.068, "plat_hi", segs=12, rings=6)
            # Center-parted sweeping brow waves arcing cleanly around the purple hood
            L.catmull_tube(
                body,
                [
                    Vector((0.010 * side, head_c[1] + 0.008, head_c[2] + head_r[2] * 0.80)),
                    Vector((0.095 * side, head_c[1] - 0.006, head_c[2] + head_r[2] * 0.68)),
                    Vector((0.180 * side, head_c[1] - 0.012, head_c[2] + head_r[2] * 0.10)),
                    Vector((0.245 * side, head_c[1] + 0.015, head_c[2] - 0.14)),
                    Vector((0.285 * side, head_c[1] + 0.042, 0.50)),
                    Vector((0.220 * side, head_c[1] + 0.050, 0.32)),
                ],
                [(0.044, 0.032), (0.060, 0.044), (0.072, 0.048), (0.082, 0.052), (0.068, 0.044), (0.016, 0.012)],
                segs=8, samples=2, pal_fn="plat_hi", cap_start="plat_hi", cap_end="plat_hi",
            )
            # 3 additional cascading multi-layered S-wave hair locks per side with dramatic flared diva curls
            for l_idx, (dx, dy, z_end, w_sc, p_hair) in enumerate((
                (0.038, 0.035, 0.24, 1.05, "plat_mid"),
                (0.072, 0.075, 0.21, 0.98, "plat_hi"),
                (0.030, 0.115, 0.23, 0.92, "plat_sh"),
            )):
                wave_out = 0.052 if l_idx % 2 == 0 else -0.018
                pts = [
                    Vector((0.045 * side, head_c[1] + 0.025 + dy * 0.2, head_c[2] + head_r[2] * 0.66)),
                    Vector(((0.195 + dx * 0.6) * side, head_c[1] + 0.020 + dy * 0.5, 0.77)),
                    Vector(((0.295 + dx + wave_out) * side, head_c[1] + 0.035 + dy * 0.8, 0.60)),
                    Vector(((0.245 + dx * 0.6) * side, head_c[1] + 0.050 + dy, 0.43)),
                    Vector(((0.305 + dx * 0.8) * side, head_c[1] + 0.065 + dy, 0.30)),
                    Vector(((0.235 + dx * 0.5) * side, head_c[1] + 0.078 + dy, z_end)),
                ]
                L.catmull_tube(
                    body, pts,
                    [
                        (0.056 * w_sc, 0.042 * w_sc),
                        (0.084 * w_sc, 0.052 * w_sc),
                        (0.096 * w_sc, 0.056 * w_sc),
                        (0.080 * w_sc, 0.048 * w_sc),
                        (0.068 * w_sc, 0.042 * w_sc),
                        (0.016 * w_sc, 0.012 * w_sc),
                    ],
                    segs=8, samples=2, pal_fn=p_hair, cap_start=p_hair, cap_end=p_hair,
                )

        # Contoured wavy back-hair cape (curved multi-ribbed arc hugging shoulders & back)
        back_arc = []
        for z_b, rx_b, y_f, y_b in (
            (head_c[2] + head_r[2] * 0.62, 0.145, head_c[1] + 0.05, head_c[1] + 0.16),
            (0.71, 0.235, head_c[1] + 0.08, head_c[1] + 0.22),
            (0.55, 0.285, head_c[1] + 0.11, head_c[1] + 0.26),
            (0.39, 0.255, head_c[1] + 0.13, head_c[1] + 0.27),
            (0.24, 0.235, head_c[1] + 0.14, head_c[1] + 0.24),
        ):
            wave_r = 0.016 if z_b < 0.65 else 0.008
            ring_b = []
            for j in range(6):
                t_x = -1.0 + 2.0 * j / 5.0
                ring_b.append(Vector((t_x * rx_b, y_f + (0.012 if j % 2 == 1 else 0.0), z_b)))
            for j in range(5, -1, -1):
                t_x = -1.0 + 2.0 * j / 5.0
                ring_b.append(Vector((t_x * rx_b * 0.92, y_b + wave_r * (1.0 if j % 2 == 0 else -0.6), z_b)))
            back_arc.append(ring_b)
        body.loft(back_arc, lambda k, _i: "plat_sh" if k >= 3 else "plat_mid", closed=True, cap_start="plat_mid", cap_end="plat_sh")

    # Voluminous flowing crimson-and-white pleated opera gown + gleaming white ruffled hem
    body.tag = "body"
    hip_z, top_z = 0.24, 0.725
    segs = 28
    gown_sec = core.Sec(
        [
            (0.022, 0.020, 0.470, 0.430, 0.445),
            (0.095, 0.020, 0.405, 0.370, 0.382),
            (0.180, 0.018, 0.310, 0.285, 0.295),
            (0.300, 0.010, 0.205, 0.188, 0.198),
            (0.425, 0.000, 0.146, 0.136, 0.142),
            (0.565, -0.020, 0.232, 0.192, 0.202),
            (0.655, -0.025, 0.196, 0.166, 0.176),
            (top_z, -0.045, 0.118, 0.106, 0.116),
        ],
        pf=0.90,
        pb=1.0,
    )
    g_rings = [gown_sec.ring(z, segs) for z in gown_sec.z]
    for k_idx, ring in enumerate(g_rings[:5]):
        amp_r = (0.145, 0.115, 0.080, 0.042, 0.014)[k_idx]
        amp_z = (0.014, 0.010, 0.005, 0.0, 0.0)[k_idx]
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs
            pleat = math.cos(10.0 * ang)
            fl = 1.0 + amp_r * pleat
            v.x *= fl
            v.y *= fl
            if amp_z > 0.0:
                v.z = max(0.018, v.z + amp_z * math.sin(10.0 * ang))

    def _gown_pal(k: int, i: int) -> str:
        sym_i = core.ring_sym_dist(i, segs)
        if k == 0:
            return "gown_white"
        if k == 1:
            return "crimson_dk" if sym_i % 2 == 0 else "main"
        if k in (2, 3):
            return "crimson_hi" if sym_i % 2 == 0 else "main"
        if k >= 5:
            return "dark"
        return "main"

    with L.mat_slot(body, "matte"):
        body.loft(g_rings, _gown_pal, closed=True, cap_start="gown_cream", cap_end="dark")

        # Layered gleaming white scalloped ruffle petals ringing the hem (strict L/R symmetry)
        n_ruff = 18
        for ri in range(n_ruff):
            sym_r = min(ri, n_ruff - 1 - ri)
            ang = -math.pi / 2 + 2.0 * math.pi * (ri + 0.5) / float(n_ruff)
            ca, sa = math.cos(ang), math.sin(ang)
            b_r = Vector((ca * 0.34, 0.02 + sa * 0.31, 0.118))
            m_r = Vector((ca * 0.44, 0.02 + sa * 0.40, 0.068))
            t_r = Vector((ca * 0.49, 0.02 + sa * 0.45, 0.024))
            L.curved_blade(
                body, b_r, m_r, t_r, 0.145, 0.175, 0.032,
                "gown_white" if sym_r % 2 == 0 else "gown_cream", "gown_cream",
                up_hint=Vector((ca, sa, 0.55)).normalized(),
            )

        # Sculpted golden-white scalloped breastplate trim & collar yoke proudly seated on front bodice
        for side in (1, -1):
            body.sphere((0.088 * side, -0.175, 0.558), 0.104, 0.056, 0.072, "plate_gold", segs=12, rings=6)
            body.sphere((0.086 * side, -0.192, 0.580), 0.082, 0.040, 0.044, "plate_white", segs=10, rings=5)
        body.sphere((0.0, -0.172, 0.555), 0.076, 0.056, 0.058, "plate_gold", segs=10, rings=5)
        # 9-scallop golden-white collar necklace trim arcing cleanly outside purple chest yoke
        for si in range(-4, 5):
            ang_s = si * 0.25
            sx = math.sin(ang_s) * 0.178
            sy = -0.025 - math.cos(ang_s) * 0.172
            sz = 0.635 + abs(si) * 0.008
            body.sphere((sx, sy, sz), 0.034, 0.028, 0.028, "plate_white" if abs(si) % 2 == 0 else "plate_gold", segs=8, rings=4)
        # Cinched golden waist sash & deep-violet throat collar
        body.rounded_belt_or_collar((0.0, 0.0, 0.425), 0.156, 0.146, 0.044, "plate_gold", "plate_sh", segs=16)
        body.sphere((0.0, -0.035, 0.708), 0.125, 0.115, 0.034, "dark", segs=12, rings=5)

        # Crimson-and-white puff shoulder sleeves solidly seated into violet shoulders
        for side in (1, -1):
            body.sphere((0.200 * side, -0.01, 0.635), 0.096, 0.090, 0.088, "main", segs=10, rings=5)
            body.sphere((0.240 * side, -0.02, 0.605), 0.072, 0.068, 0.064, "gown_white", segs=9, rings=4)

    L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "dark", head_r=head_r)

    # Expressive purple gloved arms & 5-fingered diva hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.208 * side, -0.01, 0.632))
        el = Vector((0.350 * side, -0.08, 0.515))
        wr = Vector((0.428 * side, -0.23, 0.568))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, el], [(0.056, 0.052), (0.042, 0.040)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="crimson_dk")
            L.catmull_tube(body, [el, wr], [(0.040, 0.038), (0.032, 0.032)], segs=8, samples=2, pal_fn="dark", cap_start="dark", cap_end="purple_hi")
            body.sphere(wr, 0.042, 0.040, 0.042, "purple_hi", segs=8, rings=5)
            body.sculpted_claw_hand(wr, Vector((0.22 * side, -1.0, 0.14)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.056, "purple_hi", "dark", fingers=5)

    # Grounded shoes seated solidly beneath the flared gown hem (z=0)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.16 * side, -0.02, 0.024), 0.062, 0.068, 0.024, "dark", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.24), (0.0, 0.34, 0.24)),
        ("Arm.L", "Body", (0.208, -0.01, 0.632), (0.43, -0.20, 0.59)),
        ("Arm.R", "Body", (-0.208, -0.01, 0.632), (-0.43, -0.20, 0.59)),
        ("Leg.L", "Root", (0.16, -0.02, 0.16), (0.16, -0.02, 0.024)),
        ("Leg.R", "Root", (-0.16, -0.02, 0.16), (-0.16, -0.02, 0.024)),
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
