"""Copollamon v15 reference-fidelity overhaul for 6 late-dex species:
mrmimejoe, jynxjoe, taurosjoe, porygonjoe, kabutojoe, kabutopsjoe.

Loaded lazily by `gen1_custom_late.py` via `V15B_BUILDERS`.
"""

from __future__ import annotations

import math
from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


def _v_ring_sym_x(rings: list[list[Vector]], pal_fn):
    """Verify/enforce symmetric X indexing helper (no-op wrapper for clarity)."""
    return pal_fn


# --------------------------------------------------------------------------------------
# 1. mrmimejoe (#122)
# --------------------------------------------------------------------------------------
def build_mrmime_v15b(spec: dict):
    head_c = (0.0, -0.06, 0.85)
    head_r = (0.155, 0.145, 0.135)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"horn": "#ea4c7a", "jester": "#2d6f8e", "pink_ball": "#f06892"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Iconic teal-blue curled jester horn-tufts on both sides of head + plump pink cheek circles
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Main sweeping upward & outward curled teal-blue jester horn-tuft
            horn_pts = [
                Vector((0.115 * side, head_c[1] + 0.010, head_c[2] + 0.045)),
                Vector((0.205 * side, head_c[1] + 0.018, head_c[2] + 0.115)),
                Vector((0.305 * side, head_c[1] + 0.024, head_c[2] + 0.185)),
                Vector((0.395 * side, head_c[1] + 0.028, head_c[2] + 0.220)),
                Vector((0.455 * side, head_c[1] + 0.030, head_c[2] + 0.185)),
            ]
            L.catmull_tube(
                body,
                horn_pts,
                [(0.068, 0.062), (0.084, 0.072), (0.076, 0.064), (0.048, 0.042), (0.016, 0.014)],
                segs=10,
                samples=3,
                pal_fn="jester",
                cap_start="jester",
                cap_end="jester",
            )
            # Rounded jester side-tuft lobe curving smoothly under the main horn
            lobe_pts = [
                Vector((0.165 * side, head_c[1] + 0.012, head_c[2] + 0.055)),
                Vector((0.265 * side, head_c[1] + 0.018, head_c[2] + 0.085)),
                Vector((0.345 * side, head_c[1] + 0.022, head_c[2] + 0.065)),
            ]
            L.catmull_tube(
                body,
                lobe_pts,
                [(0.054, 0.050), (0.048, 0.044), (0.018, 0.016)],
                segs=8,
                samples=2,
                pal_fn="jester",
                cap_start="jester",
                cap_end="jester",
            )
            # Plump pink cheek circles on sides of face
            body.sphere(
                (0.122 * side, head_c[1] - 0.076, head_c[2] - 0.024),
                0.036,
                0.024,
                0.036,
                "pink_ball",
                segs=10,
                rings=6,
            )

    # Fuller, plumper off-white clown torso with iconic bright magenta-red chest circle & glossy pink ball-joints
    body.tag = "body"
    hip_z, top_z = 0.34, 0.69
    segs = 18
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.02, 0.175, 0.165, 0.175),
            (hip_z + 0.08, 0.00, 0.240, 0.220, 0.225),
            (hip_z + 0.18, -0.01, 0.255, 0.235, 0.240),
            (hip_z + 0.28, -0.02, 0.205, 0.185, 0.195),
            (top_z, -0.05, 0.100, 0.094, 0.098),
        ],
        pf=0.92,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, segs) for z in torso.z], "hi", cap_start="hi", cap_end="hi")
        L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.096, 0.090, head_c, (1, 1, 1), "main", head_r=head_r)

    with L.mat_slot(body, "gloss"):
        # Iconic bright magenta-red chest circle
        body.sphere((0.0, -0.222, hip_z + 0.18), 0.088, 0.040, 0.088, "horn", segs=16, rings=8)
        # Plump glossy bright-pink ball-joints at shoulders & hips
        for side in (1, -1):
            body.sphere((0.235 * side, 0.0, 0.61), 0.105, 0.102, 0.102, "pink_ball", segs=14, rings=8)
            body.sphere((0.165 * side, 0.0, hip_z + 0.01), 0.102, 0.100, 0.100, "pink_ball", segs=14, rings=8)

    # Fuller legs with glossy bright-pink knee ball-joints and curled teal-blue jester shoes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.175 * side
        with L.mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.165 * side, 0.0, hip_z), 0.054, 0.054),
                    ((lx * 1.10, -0.04, 0.19), 0.046, 0.046),
                    ((lx, 0.0, 0.052), 0.046, 0.046),
                ],
                "main",
                segs=10,
            )
            # Curled teal-blue jester shoes
            body.sphere((lx, -0.056, 0.048), 0.068, 0.112, 0.048, "jester", segs=14, rings=8)
            curl_pts = [
                Vector((lx, -0.125, 0.046)),
                Vector((lx, -0.190, 0.070)),
                Vector((lx, -0.208, 0.122)),
                Vector((lx, -0.172, 0.148)),
            ]
            L.catmull_tube(
                body,
                curl_pts,
                [(0.044, 0.042), (0.034, 0.032), (0.025, 0.024), (0.018, 0.018)],
                segs=8,
                samples=2,
                pal_fn="jester",
                cap_start="jester",
                cap_end="jester",
            )
            body.sphere((lx, -0.172, 0.148), 0.024, 0.024, 0.024, "jester", segs=8, rings=5)
        with L.mat_slot(body, "gloss"):
            # Plump glossy bright-pink knee ball-joint
            body.sphere((lx * 1.10, -0.048, 0.19), 0.062, 0.062, 0.060, "pink_ball", segs=12, rings=7)

    # Fuller arms & BIG expressive white-gloved mime hands raised in a wall-pushing mime pose
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.235 * side, 0.0, 0.61))
        el = Vector((0.39 * side, -0.06, 0.55))
        wr = Vector((0.38 * side, -0.24, 0.69))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.052, 0.052), (0.046, 0.046), (0.048, 0.048)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="hi",
            )
            palm_c = wr + Vector((0.0, -0.024, 0.016))
            # Plump wrist cuff + BIG expressive flat-palmed white mime glove
            body.sphere(wr, 0.054, 0.048, 0.054, "hi", segs=10, rings=6)
            body.sphere(palm_c, 0.074, 0.036, 0.074, "hi", segs=14, rings=8)
            # Thumb
            th_p0 = palm_c + Vector((-0.052 * side, -0.004, 0.018))
            th_p1 = palm_c + Vector((-0.098 * side, -0.012, 0.062))
            L.catmull_tube(body, [th_p0, th_p1], [(0.024, 0.022), (0.020, 0.020)], segs=8, samples=1, pal_fn="hi", cap_start="hi", cap_end="hi")
            body.sphere(th_p1, 0.025, 0.022, 0.025, "hi", segs=8, rings=5)
            body.sphere(th_p1 + Vector((0.0, -0.014, 0.0)), 0.015, 0.011, 0.015, "pink_ball", segs=8, rings=4)
            # 4 spread fingers in wall-pushing pose with pink fingertip pads
            for f_ang in (-0.50, -0.17, 0.17, 0.50):
                fx = math.sin(f_ang) * 0.068 + 0.010 * side
                fz = math.cos(f_ang) * 0.068
                f_p0 = palm_c + Vector((fx * 0.65, -0.004, fz * 0.65))
                f_p1 = palm_c + Vector((fx * 1.48, -0.014, fz * 1.48))
                L.catmull_tube(body, [f_p0, f_p1], [(0.021, 0.020), (0.017, 0.017)], segs=8, samples=1, pal_fn="hi", cap_start="hi", cap_end="hi")
                body.sphere(f_p1, 0.023, 0.020, 0.023, "hi", segs=8, rings=5)
                body.sphere(f_p1 + Vector((0.0, -0.013, 0.0)), 0.014, 0.010, 0.014, "pink_ball", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.38), (0.0, 0.30, 0.38)),
        ("Arm.L", "Body", (0.23, 0.0, 0.61), (0.38, -0.24, 0.69)),
        ("Arm.R", "Body", (-0.23, 0.0, 0.61), (-0.38, -0.24, 0.69)),
        ("Leg.L", "Root", (0.165, 0.0, hip_z), (0.175, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, hip_z), (-0.175, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. jynxjoe (#124)
# --------------------------------------------------------------------------------------
def build_jynx_v15b(spec: dict):
    head_c = (0.0, -0.07, 0.85)
    head_r = (0.150, 0.142, 0.128)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "hair": "#f6e074",
            "hair_lt": "#fbed9c",
            "gold": "#ecc442",
            "gown": "#d83846",
            "lavender": "#966ec8",
            "white": "#f8fafc",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="dark",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    # Lush, voluminous flowing golden-blonde wavy hair locks cascading naturally around head & shoulders
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Sculpted parted crown & soft wavy bangs framing Joe's face cleanly
        for side in (1, -1):
            body.sphere((0.068 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.88), 0.115, 0.130, 0.068, "hair", segs=12, rings=6)
            # Soft swept bang lock framing temple
            L.catmull_tube(
                body,
                [
                    Vector((0.03 * side, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.92)),
                    Vector((0.125 * side, head_c[1] - 0.08, head_c[2] + head_r[2] * 0.65)),
                    Vector((0.165 * side, head_c[1] - 0.05, head_c[2] + 0.01)),
                ],
                [(0.048, 0.040), (0.056, 0.046), (0.038, 0.032)],
                segs=8,
                samples=2,
                pal_fn="hair_lt",
                cap_start="hair_lt",
                cap_end="hair_lt",
            )
        body.sphere((0.0, head_c[1] + 0.055, head_c[2] + head_r[2] * 0.78), 0.165, 0.145, 0.078, "hair", segs=14, rings=7)

        # Multi-layered cascading wavy golden-blonde hair locks sweeping past shoulders
        for side in (1, -1):
            for lock_dx, lock_dy, z_end, w_scale, h_pal in (
                (0.00, -0.01, 0.34, 1.05, "hair_lt"),
                (0.055, 0.045, 0.28, 0.95, "hair"),
                (0.025, 0.100, 0.26, 0.90, "hair"),
            ):
                pts = [
                    Vector(((0.080 + lock_dx * 0.4) * side, head_c[1] - 0.02 + lock_dy * 0.4, head_c[2] + head_r[2] * 0.76)),
                    Vector(((0.185 + lock_dx * 0.7) * side, head_c[1] - 0.02 + lock_dy * 0.6, head_c[2] + 0.01)),
                    Vector(((0.255 + lock_dx) * side, head_c[1] + 0.02 + lock_dy, 0.68)),
                    Vector(((0.220 + lock_dx * 0.8) * side, head_c[1] + 0.04 + lock_dy, 0.52)),
                    Vector(((0.275 + lock_dx * 0.9) * side, head_c[1] + 0.06 + lock_dy, 0.38)),
                    Vector(((0.205 + lock_dx * 0.6) * side, head_c[1] + 0.07 + lock_dy, z_end)),
                ]
                L.catmull_tube(
                    body,
                    pts,
                    [
                        (0.060 * w_scale, 0.050 * w_scale),
                        (0.085 * w_scale, 0.062 * w_scale),
                        (0.098 * w_scale, 0.066 * w_scale),
                        (0.088 * w_scale, 0.058 * w_scale),
                        (0.072 * w_scale, 0.048 * w_scale),
                        (0.020 * w_scale, 0.016 * w_scale),
                    ],
                    segs=10,
                    samples=3,
                    pal_fn=h_pal,
                    cap_start=h_pal,
                    cap_end=h_pal,
                )

        # Full cascading wavy back hair mantle
        back_hair = [
            [
                Vector((-0.14, head_c[1] + 0.07, head_c[2] + head_r[2] * 0.74)),
                Vector((0.14, head_c[1] + 0.07, head_c[2] + head_r[2] * 0.74)),
                Vector((0.13, head_c[1] + 0.16, head_c[2] + head_r[2] * 0.68)),
                Vector((-0.13, head_c[1] + 0.16, head_c[2] + head_r[2] * 0.68)),
            ],
            [
                Vector((-0.23, head_c[1] + 0.10, 0.68)),
                Vector((0.23, head_c[1] + 0.10, 0.68)),
                Vector((0.21, head_c[1] + 0.22, 0.68)),
                Vector((-0.21, head_c[1] + 0.22, 0.68)),
            ],
            [
                Vector((-0.27, head_c[1] + 0.13, 0.48)),
                Vector((0.27, head_c[1] + 0.13, 0.48)),
                Vector((0.25, head_c[1] + 0.26, 0.48)),
                Vector((-0.25, head_c[1] + 0.26, 0.48)),
            ],
            [
                Vector((-0.22, head_c[1] + 0.15, 0.28)),
                Vector((0.22, head_c[1] + 0.15, 0.28)),
                Vector((0.20, head_c[1] + 0.23, 0.28)),
                Vector((-0.20, head_c[1] + 0.23, 0.28)),
            ],
        ]
        body.loft(back_hair, "hair", cap_start="hair", cap_end="hair")

    # Iconic sculpted crimson opera gown with graceful flowing flared skirt pleats + crisp gold bodice/hem trim
    body.tag = "body"
    hip_z, top_z = 0.24, 0.72
    segs = 28
    gown_sec = core.Sec(
        [
            (0.032, 0.02, 0.46, 0.42, 0.44),
            (0.14, 0.02, 0.36, 0.33, 0.34),
            (0.27, 0.01, 0.23, 0.21, 0.22),
            (0.42, 0.00, 0.160, 0.150, 0.155),
            (0.56, -0.02, 0.245, 0.205, 0.215),
            (0.66, -0.02, 0.205, 0.170, 0.180),
            (top_z, -0.05, 0.115, 0.105, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    g_rings = [gown_sec.ring(z, segs) for z in gown_sec.z]
    for k_idx, ring in enumerate(g_rings[:4]):
        amp_r = (0.14, 0.10, 0.05, 0.02)[k_idx]
        amp_z = (0.014, 0.010, 0.0, 0.0)[k_idx]
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs
            pleat = math.cos(8.0 * ang)
            fl = 1.0 + amp_r * pleat
            v.x *= fl
            v.y *= fl
            if amp_z > 0.0:
                v.z = max(0.026, v.z + amp_z * math.sin(8.0 * ang))

    with L.mat_slot(body, "matte"):
        body.loft(g_rings, "main", cap_start="main", cap_end="main")
        # Crisp gold bodice trim (twin sculpted cups + waist/neckline trim)
        for side in (1, -1):
            body.sphere((0.092 * side, -0.175, 0.565), 0.096, 0.068, 0.086, "gold", segs=12, rings=6)
            body.sphere((0.092 * side, -0.198, 0.565), 0.070, 0.056, 0.064, "main", segs=10, rings=5)
        body.sphere((0.0, -0.192, 0.565), 0.052, 0.052, 0.058, "gold", segs=10, rings=5)
        # Gold waist belt & hem accent ring
        body.sphere((0.0, 0.0, 0.42), 0.172, 0.162, 0.028, "gold", segs=18, rings=5)
        body.sphere((0.0, 0.02, 0.042), 0.465, 0.435, 0.018, "gold", segs=24, rings=4)

        # Plump lavender-purple collar & shoulder puffs
        body.sphere((0.0, -0.03, 0.695), 0.165, 0.140, 0.052, "lavender", segs=14, rings=6)
        for side in (1, -1):
            body.sphere((0.205 * side, -0.01, 0.635), 0.092, 0.088, 0.086, "lavender", segs=12, rings=7)

    L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "dark", head_r=head_r)

    # Arms seated in plump lavender shoulder puffs with crisp white cuffs & expressive purple/lavender gloved hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.21 * side, -0.01, 0.63))
        el = Vector((0.35 * side, -0.08, 0.54))
        wr = Vector((0.43 * side, -0.22, 0.60))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, el], [(0.068, 0.064), (0.072, 0.068)], segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="main")
            L.catmull_tube(body, [el, wr], [(0.050, 0.048), (0.040, 0.040)], segs=10, samples=2, pal_fn="white", cap_start="white", cap_end="lavender")
            body.sphere(wr, 0.044, 0.042, 0.044, "lavender", segs=10, rings=6)
            body.sculpted_claw_hand(wr, Vector((0.25 * side, -1.0, 0.15)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.056, "lavender", "dark", fingers=5)

    # Grounded feet sitting cleanly below the gown skirt cap (no clipping)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.16 * side, 0.0, 0.012), 0.055, 0.055, 0.011, "dark", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.24), (0.0, 0.34, 0.24)),
        ("Arm.L", "Body", (0.21, -0.01, 0.63), (0.41, -0.20, 0.59)),
        ("Arm.R", "Body", (-0.21, -0.01, 0.63), (-0.41, -0.20, 0.59)),
        ("Leg.L", "Root", (0.16, 0.0, 0.16), (0.16, 0.0, 0.012)),
        ("Leg.R", "Root", (-0.16, 0.0, 0.16), (-0.16, 0.0, 0.012)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. taurosjoe (#128)
# --------------------------------------------------------------------------------------
def build_tauros_v15b(spec: dict):
    head_c = (0.0, -0.46, 0.46)
    head_r = (0.160, 0.148, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"mane": "#5a3d28", "stud": "#94a3b8", "tuft": "#5c687c"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Thick curved metallic-silver bull horns + 3 forehead studs + bull muzzle
    body.tag = "head"
    with L.mat_slot(body, "metal"):
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.115 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.62),
                    (0.305 * side, head_c[1] - 0.06, head_c[2] + head_r[2] * 0.68 + 0.08),
                    (0.345 * side, head_c[1] - 0.24, head_c[2] + head_r[2] * 0.68 + 0.26),
                    (0.245 * side, head_c[1] - 0.30, head_c[2] + head_r[2] * 0.68 + 0.37),
                ],
                [(0.056, 0.056), (0.042, 0.042), (0.024, 0.024), (0.008, 0.008)],
                segs=8,
                samples=2,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
            body.sphere((0.14 * side, head_c[1], head_c[2] + head_r[2] * 0.64), 0.062, 0.050, 0.062, "stud", segs=8, rings=5)
        for s_z, s_y, s_r in ((0.64, -0.92, 0.025), (0.86, -0.76, 0.021), (1.02, -0.52, 0.017)):
            body.sphere((0.0, head_c[1] + head_r[1] * s_y, head_c[2] + head_r[2] * s_z), s_r, s_r * 0.72, s_r, "stud", segs=8, rings=5)

    with L.mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] - head_r[1] * 0.74, head_c[2] - head_r[2] * 0.70), 0.070, 0.056, 0.038, "main", segs=10, rings=5)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.96, head_c[2] - head_r[2] * 0.74), 0.048, 0.028, 0.026, "dark", segs=8, rings=4)

    # Powerful broad-shouldered bull torso + massive shaggy layered dark-brown neck mane
    body.tag = "body"
    torso_z = 0.36
    y_chest, y_mid, y_rump = -0.28, 0.05, 0.37
    spine = [
        (y_chest - 0.10, torso_z + 0.04, 0.23, 0.21),
        (y_chest + 0.02, torso_z + 0.07, 0.35, 0.29),
        (y_mid, torso_z + 0.02, 0.24, 0.22),
        (y_rump - 0.04, torso_z + 0.02, 0.26, 0.235),
        (y_rump + 0.11, torso_z + 0.01, 0.145, 0.125),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 12), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 12))) for i in range(12)]
        for sy, sz, rx, rz in spine
    ]
    with L.mat_slot(body, "matte"):
        body.loft(rings, "main", cap_start="main", cap_end="main")
        L.neck_bridge(body, (0.0, y_chest, torso_z + 0.10), 0.20, 0.19, head_c, (1, 1, 1), "mane", head_r=head_r)
        # Massive layered shaggy dark-brown neck mane enveloping the forequarters
        body.sphere((0.0, y_chest + 0.02, torso_z + 0.08), 0.36, 0.28, 0.29, "mane", segs=12, rings=7)
        body.sphere((0.0, y_chest - 0.10, torso_z + 0.03), 0.30, 0.22, 0.25, "mane", segs=12, rings=6)
        # Layered shaggy mane tufts around chest, shoulders & crest
        for i in range(16):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 16
            p0 = Vector((math.cos(ang) * 0.24, y_chest + 0.02 + math.sin(ang) * 0.18, torso_z + 0.10))
            p1 = Vector((math.cos(ang) * 0.40, y_chest - 0.02 + math.sin(ang) * 0.24, torso_z - 0.14))
            body.cone(p0, p1, 0.078, "mane", segs=6)
        # Dewlap / chest beard
        body.fur_plume((0.0, y_chest - 0.20, torso_z - 0.02), (0.0, y_chest - 0.30, torso_z - 0.12), (0.0, y_chest - 0.24, torso_z - 0.25), 0.18, 0.13, "mane", "mane", segs=6)
        # Hip/shoulder socket spheres inside body
        for sx, sy in ((0.20, y_chest + 0.06), (-0.20, y_chest + 0.06), (0.17, y_rump - 0.06), (-0.17, y_rump - 0.06)):
            body.sphere((sx, sy, torso_z - 0.02), 0.09, 0.09, 0.09, "main", segs=8, rings=5)

    # Muscular tan hindquarters & hooved legs seated cleanly in hips/shoulders
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.21, y_chest + 0.06),
        ("arm_r", True, -1, 0.21, y_chest + 0.06),
        ("leg_l", False, 1, 0.18, y_rump - 0.06),
        ("leg_r", False, -1, 0.18, y_rump - 0.06),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.078, 0.044, "main", "dark", hoof=True)

    # 3 dynamic whipping multi-tuft bull tails
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        for mid_x, arc_x, arc_z in ((-0.22, -0.36, 0.72), (0.04, -0.02, 0.86), (0.24, 0.38, 0.62)):
            pts_t = [
                (0.0, y_rump + 0.09, torso_z + 0.06),
                (mid_x, y_rump + 0.28, torso_z + 0.22),
                (arc_x * 1.15, y_rump + 0.46, arc_z * 0.88),
                (arc_x, y_rump + 0.52, arc_z),
            ]
            L.catmull_tube(body, pts_t, [(0.024, 0.024), (0.017, 0.017), (0.014, 0.014), (0.012, 0.012)], segs=6, samples=2, pal_fn="mane", cap_start="main", cap_end="mane")
            tip_p = Vector((arc_x, y_rump + 0.52, arc_z))
            body.sphere(tip_p + Vector((0.0, 0.03, 0.04)), 0.052, 0.060, 0.060, "tuft", segs=8, rings=5)
            body.fur_plume(pts_t[-2], pts_t[-1], (arc_x * 0.90, y_rump + 0.60, arc_z + 0.14), 0.115, 0.082, "tuft", "tuft", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.16), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.08)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.09, torso_z + 0.06), (0.0, y_rump + 0.46, 0.68)),
        ("Arm.L", "Root", (0.18, y_chest + 0.06, torso_z - 0.02), (0.20, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-0.18, y_chest + 0.06, torso_z - 0.02), (-0.20, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (0.16, y_rump - 0.06, torso_z - 0.02), (0.17, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-0.16, y_rump - 0.06, torso_z - 0.02), (-0.17, y_rump - 0.08, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. porygonjoe (#137)
# --------------------------------------------------------------------------------------
def build_porygon_v15b(spec: dict):
    # Crisp geometric origami low-poly cyber-duck: sharp angular faceted pink head,
    # pointed cyan geometric beak below Joe's face, beveled angular pink chest & cyan belly/tail wedge,
    # and sharp angular triangular cyan legs/feet seated cleanly to the body.
    head_c = (0.0, -0.10, 0.62)
    head_r = (0.165, 0.165, 0.140)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=(0.0, -0.138, 0.635),
        flush_r=(0.132, 0.115, 0.110),
        flush_scale=(0.80, 0.78),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.015,
    )

    body.tag = "head"
    with L.mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        # Sharp octagonal origami head prism (flat-faceted planes, crisp crown)
        head_rings = [
            [
                Vector((-0.09, hy - 0.11, hz - 0.12)),
                Vector((0.09, hy - 0.11, hz - 0.12)),
                Vector((0.18, hy - 0.02, hz - 0.10)),
                Vector((0.17, hy + 0.13, hz - 0.08)),
                Vector((0.08, hy + 0.22, hz - 0.06)),
                Vector((-0.08, hy + 0.22, hz - 0.06)),
                Vector((-0.17, hy + 0.13, hz - 0.08)),
                Vector((-0.18, hy - 0.02, hz - 0.10)),
            ],
            [
                Vector((-0.115, hy - 0.13, hz - 0.02)),
                Vector((0.115, hy - 0.13, hz - 0.02)),
                Vector((0.22, hy - 0.02, hz + 0.00)),
                Vector((0.21, hy + 0.15, hz + 0.02)),
                Vector((0.10, hy + 0.26, hz + 0.04)),
                Vector((-0.10, hy + 0.26, hz + 0.04)),
                Vector((-0.21, hy + 0.15, hz + 0.02)),
                Vector((-0.22, hy - 0.02, hz + 0.00)),
            ],
            [
                Vector((-0.105, hy - 0.12, hz + 0.08)),
                Vector((0.105, hy - 0.12, hz + 0.08)),
                Vector((0.19, hy + 0.00, hz + 0.10)),
                Vector((0.18, hy + 0.15, hz + 0.12)),
                Vector((0.08, hy + 0.23, hz + 0.13)),
                Vector((-0.08, hy + 0.23, hz + 0.13)),
                Vector((-0.18, hy + 0.15, hz + 0.12)),
                Vector((-0.19, hy + 0.00, hz + 0.10)),
            ],
            [
                Vector((-0.065, hy - 0.07, hz + 0.16)),
                Vector((0.065, hy - 0.07, hz + 0.16)),
                Vector((0.11, hy + 0.02, hz + 0.17)),
                Vector((0.10, hy + 0.13, hz + 0.18)),
                Vector((0.05, hy + 0.18, hz + 0.185)),
                Vector((-0.05, hy + 0.18, hz + 0.185)),
                Vector((-0.10, hy + 0.13, hz + 0.18)),
                Vector((-0.11, hy + 0.02, hz + 0.17)),
            ],
        ]
        body.loft(head_rings, "main", cap_start="main", cap_end="main")

        # Pointed cyan geometric duck-beak wedge directly below Joe's face
        beak_rings = [
            [
                Vector((-0.095, hy - 0.10, hz - 0.095)),
                Vector((0.0, hy - 0.115, hz - 0.090)),
                Vector((0.095, hy - 0.10, hz - 0.095)),
                Vector((0.105, hy - 0.09, hz - 0.130)),
                Vector((0.0, hy - 0.09, hz - 0.165)),
                Vector((-0.105, hy - 0.09, hz - 0.130)),
            ],
            [
                Vector((-0.065, hy - 0.23, hz - 0.090)),
                Vector((0.0, hy - 0.245, hz - 0.086)),
                Vector((0.065, hy - 0.23, hz - 0.090)),
                Vector((0.075, hy - 0.22, hz - 0.125)),
                Vector((0.0, hy - 0.22, hz - 0.152)),
                Vector((-0.075, hy - 0.22, hz - 0.125)),
            ],
            [
                Vector((-0.022, hy - 0.37, hz - 0.105)),
                Vector((0.0, hy - 0.385, hz - 0.102)),
                Vector((0.022, hy - 0.37, hz - 0.105)),
                Vector((0.028, hy - 0.36, hz - 0.130)),
                Vector((0.0, hy - 0.36, hz - 0.145)),
                Vector((-0.028, hy - 0.36, hz - 0.130)),
            ],
        ]
        body.loft(beak_rings, "dark", cap_start="dark", cap_end="hi")

    # Crisp beveled angular pink chest/body & cyan polygon belly wedge
    body.tag = "body"
    hip_z, top_z = 0.15, 0.48
    with L.mat_slot(body, "gloss"):
        body_rings = [
            [
                Vector((-0.10, -0.14, hip_z)),
                Vector((0.0, -0.22, hip_z + 0.01)),
                Vector((0.10, -0.14, hip_z)),
                Vector((0.18, 0.00, hip_z)),
                Vector((0.15, 0.14, hip_z)),
                Vector((0.08, 0.22, hip_z)),
                Vector((-0.08, 0.22, hip_z)),
                Vector((-0.15, 0.14, hip_z)),
                Vector((-0.18, 0.00, hip_z)),
            ],
            [
                Vector((-0.14, -0.19, hip_z + 0.08)),
                Vector((0.0, -0.30, hip_z + 0.09)),
                Vector((0.14, -0.19, hip_z + 0.08)),
                Vector((0.23, 0.00, hip_z + 0.08)),
                Vector((0.19, 0.16, hip_z + 0.08)),
                Vector((0.10, 0.25, hip_z + 0.08)),
                Vector((-0.10, 0.25, hip_z + 0.08)),
                Vector((-0.19, 0.16, hip_z + 0.08)),
                Vector((-0.23, 0.00, hip_z + 0.08)),
            ],
            [
                Vector((-0.14, -0.18, hip_z + 0.18)),
                Vector((0.0, -0.28, hip_z + 0.18)),
                Vector((0.14, -0.18, hip_z + 0.18)),
                Vector((0.22, 0.00, hip_z + 0.18)),
                Vector((0.18, 0.15, hip_z + 0.18)),
                Vector((0.09, 0.23, hip_z + 0.18)),
                Vector((-0.09, 0.23, hip_z + 0.18)),
                Vector((-0.18, 0.15, hip_z + 0.18)),
                Vector((-0.22, 0.00, hip_z + 0.18)),
            ],
            [
                Vector((-0.09, -0.12, top_z)),
                Vector((0.0, -0.16, top_z)),
                Vector((0.09, -0.12, top_z)),
                Vector((0.13, 0.00, top_z)),
                Vector((0.11, 0.10, top_z)),
                Vector((0.06, 0.15, top_z)),
                Vector((-0.06, 0.15, top_z)),
                Vector((-0.11, 0.10, top_z)),
                Vector((-0.13, 0.00, top_z)),
            ],
        ]
        # Symmetric cyan front wedge (quads 0 and 1, spanning v0->v1->v2 around x=0) and pink torso sides/back
        body.loft(body_rings, lambda _k, i: "dark" if i in (0, 1) else "main", cap_start="main", cap_end="main")

        # Angular pink neck prism
        body.loft(
            [
                [Vector((-0.075, -0.10, top_z - 0.02)), Vector((0.075, -0.10, top_z - 0.02)), Vector((0.095, 0.04, top_z - 0.02)), Vector((-0.095, 0.04, top_z - 0.02))],
                [Vector((-0.075, -0.12, head_c[2] - 0.06)), Vector((0.075, -0.12, head_c[2] - 0.06)), Vector((0.095, 0.02, head_c[2] - 0.06)), Vector((-0.095, 0.02, head_c[2] - 0.06))],
            ],
            "main",
            cap_start="main",
            cap_end="main",
        )
        # Hip sockets inside body for legs
        for side in (1, -1):
            body.sphere((0.16 * side, 0.0, 0.18), 0.06, 0.08, 0.06, "main", segs=6, rings=4)

        # Sharp angular triangular/prism cyan legs/feet seated cleanly to the body
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            lx = 0.21 * side
            body.loft(
                [
                    [Vector((lx * 0.74, -0.28, 0.0)), Vector((lx * 1.0, -0.32, 0.0)), Vector((lx * 1.24, -0.26, 0.0)), Vector((lx * 1.26, 0.15, 0.0)), Vector((lx * 0.74, 0.15, 0.0))],
                    [Vector((lx * 0.72, -0.22, 0.09)), Vector((lx * 1.0, -0.25, 0.09)), Vector((lx * 1.20, -0.20, 0.09)), Vector((lx * 1.20, 0.14, 0.09)), Vector((lx * 0.72, 0.14, 0.09))],
                    [Vector((lx * 0.70, -0.12, 0.24)), Vector((lx * 0.92, -0.14, 0.24)), Vector((lx * 1.08, -0.10, 0.22)), Vector((lx * 1.06, 0.12, 0.22)), Vector((lx * 0.70, 0.12, 0.24))],
                ],
                "dark",
                cap_start="hi",
                cap_end="hi",
            )

        # Sharp upward-angled polygonal cyan tail wedge
        body.tag = "tail"
        body.loft(
            [
                [Vector((-0.070, 0.16, 0.19)), Vector((0.0, 0.14, 0.20)), Vector((0.070, 0.16, 0.19)), Vector((0.070, 0.26, 0.26)), Vector((-0.070, 0.26, 0.26))],
                [Vector((-0.048, 0.27, 0.42)), Vector((0.0, 0.25, 0.43)), Vector((0.048, 0.27, 0.42)), Vector((0.048, 0.35, 0.46)), Vector((-0.048, 0.35, 0.46))],
                [Vector((-0.020, 0.42, 0.76)), Vector((0.0, 0.41, 0.77)), Vector((0.020, 0.42, 0.76)), Vector((0.020, 0.48, 0.74)), Vector((-0.020, 0.48, 0.74))],
            ],
            "dark",
            cap_start="dark",
            cap_end="hi",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.22), (0.0, 0.44, 0.72)),
        ("Arm.L", "Body", (0.14, 0.0, 0.34), (0.18, -0.02, 0.32)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.34), (-0.18, -0.02, 0.32)),
        ("Leg.L", "Root", (0.16, 0.0, 0.18), (0.21, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, 0.18), (-0.21, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. kabutojoe (#140)
# --------------------------------------------------------------------------------------
def build_kabuto_v15b(spec: dict):
    flush_c = (0.0, -0.205, 0.195)
    flush_r = (0.24, 0.18, 0.155)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"body_dk": "#1c1412", "navy": "#141826", "shell_dk": "#6e4322", "leg": "#e6ba5c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.78, 0.76),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.010,
    )

    body.tag = "body"
    R, RYF, RYB, CY = 0.40, 0.37, 0.40, 0.04
    rim_z, dome_h = 0.125, 0.38
    segs = 20
    keys = [
        (rim_z - 0.028, CY, R * 0.95, RYF * 0.95, RYB * 0.95),
        (rim_z - 0.004, CY, R * 1.03, RYF * 1.03, RYB * 1.03),
    ]
    for deg in (0, 16, 32, 48, 62, 74, 84):
        a = math.radians(deg)
        keys.append((rim_z + dome_h * math.sin(a), CY, R * math.cos(a), RYF * math.cos(a), RYB * math.cos(a)))
    top_z = rim_z + dome_h + 0.015
    keys.append((top_z, CY, 0.038, 0.038, 0.038))
    shell_sec = core.Sec(keys, pf=0.92, pb=0.96)
    z_bay = 0.335

    def _kab_ring(zv):
        ring = shell_sec.ring(zv, segs)
        if zv < z_bay:
            out = []
            for idx, pt in enumerate(ring):
                th = -math.pi / 2 + 2.0 * math.pi * idx / segs
                fa = max(0.0, (-math.sin(th) - 0.12) / 0.88)
                if fa > 0.0:
                    pt = Vector((pt.x, pt.y, max(pt.z, zv + (z_bay - zv) * (fa ** 0.72))))
                out.append(pt)
            return out
        return ring

    with L.mat_slot(body, "gloss"):
        body.loft([_kab_ring(z) for z in shell_sec.z], lambda k, _i: "shell_dk" if k <= 1 else "main", cap_start="dark", cap_end="main")
        # Sculpted dorsal shell ridge plates (low, wide trilobite segments instead of a thin stick)
        for ry, rz_off, rw in ((-0.10, 0.006, 0.09), (0.06, 0.008, 0.11), (0.22, 0.006, 0.09)):
            ez = L.b6b_dome_z(shell_sec, 0.0, ry, rim_z, top_z) + rz_off
            body.sphere((0.0, ry, ez - 0.012), rw, 0.065, 0.022, "shell_dk", segs=10, rings=4)
        # Two glossy black dorsal eye-spots on top of the carapace
        for side in (1, -1):
            ex, ey = 0.155 * side, -0.02
            ez = L.b6b_dome_z(shell_sec, ex, ey, rim_z, top_z)
            body.sphere((ex, ey, ez - 0.001), 0.036, 0.026, 0.014, "dark", segs=8, rings=4)

    with L.mat_slot(body, "matte"):
        # Dark recessed ventral shadow cavity framing Joe's face cleanly
        body.sphere((0.0, CY, rim_z + 0.010), R * 1.00, RYF * 0.96, 0.085, "body_dk", segs=14, rings=6)
        body.sphere((0.0, 0.0, 0.145), 0.36, 0.26, 0.085, "body_dk", segs=14, rings=6)
        body.tag = "head"
        body.sphere((flush_c[0], flush_c[1] + 0.012, flush_c[2]), flush_r[0], flush_r[1], flush_r[2], "body_dk", segs=14, rings=8)
        body.tag = "body"

    # 2 front curved amber mandibles/pincers + 4 tucked amber legs seated inside carapace
    for tag, side in (("arm_l", 1), ("arm_r", -1)):
        body.tag = tag
        L.catmull_tube(
            body,
            [(0.18 * side, -0.24, 0.095), (0.31 * side, -0.35, 0.052), (0.39 * side, -0.33, 0.088), (0.38 * side, -0.26, 0.155)],
            [(0.042, 0.036), (0.046, 0.032), (0.034, 0.024), (0.006, 0.006)],
            segs=7,
            samples=3,
            pal_fn="leg",
            cap_start="leg",
            cap_end="leg",
            up_hint=Vector((0, 0, 1)),
        )

    for tag, side in (("leg_l", 1), ("leg_r", -1)):
        body.tag = tag
        for ly, lx in ((0.02, 0.33), (0.20, 0.31)):
            body.limb(
                [
                    ((lx * 0.72 * side, ly, rim_z + 0.01), 0.032, 0.032),
                    ((lx * 0.96 * side, ly - 0.02, 0.055), 0.024, 0.024),
                    ((lx * 0.86 * side, ly - 0.05, 0.014), 0.015, 0.014),
                ],
                "leg",
                segs=6,
                cap_start="leg",
                cap_end="dark",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, -0.10, 0.30)),
        ("Head", "Body", (0.0, -0.16, 0.18), (0.0, -0.22, 0.34)),
        ("Tail", "Body", (0.0, 0.24, 0.14), (0.0, 0.40, 0.12)),
        ("Arm.L", "Body", (0.18, -0.20, 0.10), (0.38, -0.32, 0.12)),
        ("Arm.R", "Body", (-0.18, -0.20, 0.10), (-0.38, -0.32, 0.12)),
        ("Leg.L", "Body", (0.24, 0.10, 0.11), (0.32, 0.10, 0.02)),
        ("Leg.R", "Body", (-0.24, 0.10, 0.11), (-0.32, 0.10, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 6. kabutopsjoe (#141)
# --------------------------------------------------------------------------------------
def build_kabutops_v15b(spec: dict):
    head_c = (0.0, -0.15, 0.84)
    head_r = (0.168, 0.150, 0.118)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"scythe": "#f3edd8", "claw": "#f3edd8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Dramatic sweeping wide flat crescent helmet-crest wrapping Joe's brow
    body.tag = "head"
    with L.mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        visor_rings = [
            [
                Vector((0.0, hy - 0.175, hz + 0.036)),
                Vector((0.180, hy - 0.090, hz + 0.024)),
                Vector((0.280, hy + 0.045, hz + 0.048)),
                Vector((0.195, hy + 0.190, hz + 0.072)),
                Vector((0.0, hy + 0.160, hz + 0.066)),
                Vector((-0.195, hy + 0.190, hz + 0.072)),
                Vector((-0.280, hy + 0.045, hz + 0.048)),
                Vector((-0.180, hy - 0.090, hz + 0.024)),
            ],
            [
                Vector((0.0, hy - 0.190, hz + 0.080)),
                Vector((0.215, hy - 0.075, hz + 0.074)),
                Vector((0.365, hy + 0.080, hz + 0.120)),
                Vector((0.235, hy + 0.220, hz + 0.145)),
                Vector((0.0, hy + 0.140, hz + 0.120)),
                Vector((-0.235, hy + 0.220, hz + 0.145)),
                Vector((-0.365, hy + 0.080, hz + 0.120)),
                Vector((-0.215, hy - 0.075, hz + 0.074)),
            ],
            [
                Vector((0.0, hy - 0.118, hz + 0.112)),
                Vector((0.145, hy - 0.045, hz + 0.128)),
                Vector((0.250, hy + 0.085, hz + 0.164)),
                Vector((0.145, hy + 0.175, hz + 0.176)),
                Vector((0.0, hy + 0.105, hz + 0.160)),
                Vector((-0.145, hy + 0.175, hz + 0.176)),
                Vector((-0.250, hy + 0.085, hz + 0.164)),
                Vector((-0.145, hy - 0.045, hz + 0.128)),
            ],
            [
                Vector((0.0, hy - 0.035, hz + 0.150)),
                Vector((0.072, hy + 0.015, hz + 0.158)),
                Vector((0.115, hy + 0.080, hz + 0.176)),
                Vector((0.062, hy + 0.120, hz + 0.180)),
                Vector((0.0, hy + 0.088, hz + 0.174)),
                Vector((-0.062, hy + 0.120, hz + 0.180)),
                Vector((-0.115, hy + 0.080, hz + 0.176)),
                Vector((-0.072, hy + 0.015, hz + 0.158)),
            ],
        ]
        body.loft(visor_rings, "main", cap_start="dark", cap_end="main")
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.16 * side, hy - 0.01, hz + 0.05),
                (0.35 * side, hy + 0.15, hz + 0.15),
                (0.50 * side, hy + 0.34, hz + 0.29),
                0.145,
                0.155,
                0.048,
                "main",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )

    # Armored chitinous brown rib-thorax with strictly symmetric pale belly plates
    body.tag = "body"
    hip_z, top_z = 0.28, 0.72
    segs = 12
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.15, 0.13, 0.15),
            (hip_z + 0.10, 0.03, 0.138, 0.128, 0.132),
            (hip_z + 0.20, -0.01, 0.192, 0.158, 0.162),
            (hip_z + 0.29, -0.035, 0.258, 0.198, 0.192),
            (top_z - 0.06, -0.08, 0.23, 0.18, 0.18),
            (top_z, -0.11, 0.12, 0.10, 0.11),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_i = {0, 1, 10, 11}
    body.loft([torso.ring(z, segs) for z in torso.z], lambda k, i: "hi" if (i in front_i and k >= 1) else "dark", cap_start="dark", cap_end="dark")
    L.neck_bridge(body, (0.0, -0.10, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "dark", pal_front="hi", head_r=head_r)

    with L.mat_slot(body, "gloss"):
        # Dorsal armored carapace & chitinous rib plates
        body.sphere((0.0, 0.08, 0.54), 0.225, 0.145, 0.205, "dark", segs=12, rings=7)
        for sz in (0.42, 0.52, 0.62):
            body.cone((0.0, 0.15, sz), (0.0, 0.31, sz + 0.09), 0.036, "main", segs=6)
        # Body-tagged shoulder & hip sockets for clean limb seating
        for side in (1, -1):
            body.sphere((0.22 * side, -0.04, 0.65), 0.084, 0.074, 0.068, "dark", segs=10, rings=5)
            body.sphere((0.142 * side, 0.01, hip_z + 0.02), 0.092, 0.098, 0.094, "main", segs=9, rings=5)

    # Fierce long curved ivory scythe-arms seated in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.22 * side, -0.04, 0.65))
        el = Vector((0.36 * side, -0.10, 0.55))
        wr = Vector((0.34 * side, -0.25, 0.63))
        L.catmull_tube(body, [sh, el, wr], [(0.048, 0.046), (0.040, 0.038), (0.036, 0.034)], segs=8, samples=2, pal_fn="main", cap_start="dark", cap_end="dark")
        with L.mat_slot(body, "gloss"):
            L.curved_blade(
                body,
                wr,
                wr + Vector((0.08 * side, -0.28, -0.04)),
                wr + Vector((-0.02 * side, -0.50, -0.52)),
                0.128,
                0.168,
                0.058,
                "scythe",
                "horn",
                up_hint=Vector((side, 0, 0)),
            )

    # Agile digitigrade legs seated in hip sockets
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.148 * side
        body.limb(
            [
                ((fx * 0.92, 0.01, hip_z + 0.01), 0.088, 0.094),
                ((fx * 1.04, -0.05, hip_z * 0.52), 0.054, 0.058),
                ((fx, 0.01, 0.038), 0.040, 0.044),
            ],
            "dark",
            segs=8,
            cap_start="main",
            cap_end="dark",
        )
        L.arched_paw(body, fx, -0.048, 0.0, 0.115, 0.172, 0.052, "main", pal_claw="horn", claw_count=2)

    # Pointed armored tail
    body.tag = "tail"
    L.catmull_tube(body, [(0.0, 0.14, 0.30), (0.0, 0.40, 0.24), (0.0, 0.68, 0.31)], [(0.066, 0.062), (0.044, 0.042), (0.008, 0.008)], segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.10, top_z)),
        ("Head", "Body", (0.0, -0.10, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.30), (0.0, 0.62, 0.31)),
        ("Arm.L", "Body", (0.21, -0.04, 0.65), (0.34, -0.25, 0.62)),
        ("Arm.R", "Body", (-0.21, -0.04, 0.65), (-0.34, -0.25, 0.62)),
        ("Leg.L", "Root", (0.14, 0.01, hip_z), (0.148, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.01, hip_z), (-0.148, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


V15B_BUILDERS = {
    "mrmimejoe": build_mrmime_v15b,
    "jynxjoe": build_jynx_v15b,
    "taurosjoe": build_tauros_v15b,
    "porygonjoe": build_porygon_v15b,
    "kabutojoe": build_kabuto_v15b,
    "kabutopsjoe": build_kabutops_v15b,
}
