"""High-detail v23 overrides for Gen-1 Batch 5 Copollamon (#104-#125).

Reuses shared rig, face, and export helpers from `blender.gen1_custom_late` and
`blender.core` without modifying `gen1_custom_late.py`.
"""

from __future__ import annotations

import math
from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


def build_chansey_v23(spec: dict):
    """Plump lovable pastel-pink egg body, 6 lush sweeping curved pink hair-tendrils with rose tips,
    and a large rounded belly pouch cradling a big gleaming snow-white egg below Joe's chin.
    """
    c = (0.0, 0.02, 0.46)
    rx = 0.375
    fc = (0.0, 0.006, 0.60)
    fr = (0.388, 0.362, 0.380)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "egg": "#fdf9f1",
            "main": "#fac4d4",
            "hi": "#fde0e9",
            "dark": "#d97a98",
            "pouch": "#ee9cb6",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.64, 0.60),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.028,
    )

    body.tag = "body"
    segs = 24
    # Smooth, luxuriously plump pear-shaped Chansey egg silhouette (wider cushioned lower hips, soft crown)
    egg_sec = core.Sec(
        [
            (0.080, 0.032, 0.285, 0.256, 0.275),
            (0.19, 0.018, 0.418, 0.378, 0.394),
            (0.32, 0.012, 0.432, 0.392, 0.408),
            (0.46, 0.010, 0.398, 0.368, 0.380),
            (0.60, 0.014, 0.340, 0.320, 0.330),
            (0.73, 0.020, 0.258, 0.244, 0.250),
            (0.83, 0.026, 0.175, 0.166, 0.170),
            (0.89, 0.030, 0.098, 0.094, 0.096),
        ],
        pf=0.95,
        pb=1.0,
    )
    vr_egg = body.loft(
        [egg_sec.ring(z, segs) for z in egg_sec.z],
        lambda k, _i: "hi" if k >= 6 else "main",
        cap_start="main",
    )
    body.fan(vr_egg[-1], Vector((0.0, 0.032, 0.922)), "hi")

    # BIG iconic rounded warm-pink belly pouch cradling a LARGE gleaming smooth snow-white egg!
    pouch_rings = [
        [
            Vector((-0.185, -0.305, 0.325)),
            Vector((-0.112, -0.445, 0.238)),
            Vector((0.0, -0.482, 0.205)),
            Vector((0.112, -0.445, 0.238)),
            Vector((0.185, -0.305, 0.325)),
            Vector((0.110, -0.345, 0.305)),
            Vector((0.0, -0.365, 0.290)),
            Vector((-0.110, -0.345, 0.305)),
        ],
        [
            Vector((-0.205, -0.285, 0.315)),
            Vector((-0.125, -0.440, 0.175)),
            Vector((0.0, -0.478, 0.132)),
            Vector((0.125, -0.440, 0.175)),
            Vector((0.205, -0.285, 0.315)),
            Vector((0.118, -0.320, 0.295)),
            Vector((0.0, -0.338, 0.282)),
            Vector((-0.118, -0.320, 0.295)),
        ],
        [
            Vector((-0.162, -0.288, 0.178)),
            Vector((-0.092, -0.382, 0.118)),
            Vector((0.0, -0.410, 0.098)),
            Vector((0.092, -0.382, 0.118)),
            Vector((0.162, -0.288, 0.178)),
            Vector((0.092, -0.305, 0.178)),
            Vector((0.0, -0.315, 0.170)),
            Vector((-0.092, -0.305, 0.178)),
        ],
    ]
    body.loft(pouch_rings, "pouch", cap_start="pouch", cap_end="pouch")
    pouch_arc = [
        (-0.195, -0.298, 0.322),
        (-0.120, -0.438, 0.236),
        (0.0, -0.476, 0.202),
        (0.120, -0.438, 0.236),
        (0.195, -0.298, 0.322),
    ]
    L.catmull_tube(
        body,
        pouch_arc,
        [(0.028, 0.026), (0.036, 0.032), (0.040, 0.034), (0.036, 0.032), (0.028, 0.026)],
        segs=8,
        samples=2,
        pal_fn="dark",
        cap_start="dark",
        cap_end="dark",
    )
    # BIG gleaming smooth snow-white egg poking proudly halfway out of the soft belly pouch (cleanly clear of Joe's chin!)
    with L.mat_slot(body, "gloss"):
        body.sphere((0.0, -0.352, 0.284), 0.156, 0.138, 0.172, "egg", segs=18, rings=12)

    # 6 soft, plump, gently downward-and-backward curving pink ear-tendrils with rose teardrop tips (authentic Chansey!)
    for side in (1, -1):
        for dz_t, dy_t, len_t, drop_z, rad_t in (
            (0.245, 0.020, 0.195, -0.020, 0.068),
            (0.165, 0.042, 0.225, -0.075, 0.072),
            (0.085, 0.060, 0.185, -0.115, 0.064),
        ):
            p0 = Vector((rx * 0.56 * side, dy_t, c[2] + dz_t))
            p1 = Vector(((rx * 0.84 + len_t * 0.42) * side, dy_t + 0.030, c[2] + dz_t + drop_z * 0.25))
            p2 = Vector(((rx * 0.90 + len_t * 0.80) * side, dy_t + 0.062, c[2] + dz_t + drop_z * 0.72))
            p3 = Vector(((rx * 0.92 + len_t) * side, dy_t + 0.082, c[2] + dz_t + drop_z))
            L.catmull_tube(
                body,
                [p0, p1, p2, p3],
                [
                    (rad_t * 0.96, rad_t * 0.78),
                    (rad_t * 1.18, rad_t * 0.88),
                    (rad_t * 1.10, rad_t * 0.82),
                    (rad_t * 0.78, rad_t * 0.66),
                ],
                segs=12,
                samples=2,
                pal_fn=lambda k, _i: "dark" if k >= 5 else "main",
                cap_start="main",
                cap_end="dark",
            )
            body.sphere(p3, rad_t * 0.84, rad_t * 0.72, rad_t * 0.70, "dark", segs=12, rings=7)

    # Cute stubby rounded pink arms hugging warmly inward toward the egg!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        L.catmull_tube(
            body,
            [
                (rx * 0.78 * side, -0.10, 0.44),
                (rx * 0.98 * side, -0.24, 0.42),
                (rx * 0.86 * side, -0.35, 0.41),
            ],
            [(0.072, 0.062), (0.064, 0.056), (0.052, 0.048)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((rx * 0.86 * side, -0.35, 0.41), 0.052, 0.050, 0.048, "hi", segs=8, rings=5)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        # Proximal hip-ankle stub keeps foot solidly anchored through Hit/Attack animations
        body.sphere((0.205 * side, -0.105, 0.125), 0.072, 0.076, 0.068, "main", segs=10, rings=5)
        L.catmull_tube(
            body,
            [(0.205 * side, -0.105, 0.125), (0.218 * side, -0.145, 0.088), (0.225 * side, -0.180, 0.056)],
            [(0.066, 0.064), (0.064, 0.062), (0.062, 0.060)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "main" if k == 0 else "dark",
            cap_start="main",
            cap_end="dark",
        )
        # Cute wide rose oval feet planted cleanly forward beneath the egg base
        body.sphere((0.228 * side, -0.205, 0.054), 0.106, 0.134, 0.054, "dark", segs=14, rings=7)
    body.tag = "tail"
    body.sphere((0.0, 0.34, 0.22), 0.095, 0.105, 0.082, "main", segs=10, rings=6)
    body.cone((0.0, 0.34, 0.22), (0.0, 0.52, 0.28), (0.082, 0.018), "main", segs=10)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.0, 0.72)),
        ("Head", "Body", (0.0, -0.02, 0.56), (0.0, -0.04, 0.84)),
        ("Tail", "Body", (0.0, 0.30, 0.22), (0.0, 0.52, 0.28)),
        ("Arm.L", "Body", (rx * 0.90, -0.09, 0.45), (rx * 1.12, -0.29, 0.52)),
        ("Arm.R", "Body", (-rx * 0.90, -0.09, 0.45), (-rx * 1.12, -0.29, 0.52)),
        ("Leg.L", "Root", (0.205, -0.105, 0.125), (0.228, -0.24, 0.03)),
        ("Leg.R", "Root", (-0.205, -0.105, 0.125), (-0.228, -0.24, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.24, 0.58))


def build_electabuzz_v23(spec: dict):
    """Athletic feline-oni Electabuzz with clean twin bobble antennae (NO sunflower halo!),
    bold black lightning tiger-stripes, sculpted brow bolts, and long striped tail.
    """
    head_c = (0.0, -0.08, 0.86)
    head_r = (0.164, 0.150, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"spark": "#fde047", "claw": "#ede8d8", "main": "#f2be26", "hi": "#f8cf46"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    hx, hy, hz = head_c

    body.tag = "head"
    for side in (1, -1):
        # Twin signature bobble antennae rooted cleanly into skull sockets
        body.sphere((0.062 * side, hy + 0.015, hz + head_r[2] * 0.74), 0.042, 0.042, 0.036, "dark", segs=8, rings=5)
        ant_tip_z = hz + head_r[2] * 0.82 + 0.235
        L.catmull_tube(
            body,
            [
                (0.062 * side, hy + 0.015, hz + head_r[2] * 0.76),
                (0.118 * side, hy + 0.035, hz + head_r[2] * 0.82 + 0.115),
                (0.142 * side, hy + 0.052, ant_tip_z),
            ],
            [(0.028, 0.028), (0.022, 0.022), (0.020, 0.020)],
            segs=8,
            samples=2,
            pal_fn="dark",
            cap_start="dark",
            cap_end="dark",
        )
        with L.mat_slot(body, "emissive"):
            body.sphere((0.138 * side, hy + 0.050, ant_tip_z - 0.038), 0.028, 0.028, 0.018, "spark", segs=8, rings=4)
        body.sphere((0.145 * side, hy + 0.052, ant_tip_z + 0.010), 0.052, 0.052, 0.054, "dark", segs=10, rings=6)

        # Clean modest feline ear tuft & single swept cheek tuft (NO sunflower halo!)
        body.cone(
            (0.115 * side, hy + 0.03, hz + head_r[2] * 0.45),
            (0.225 * side, hy + 0.08, hz + head_r[2] * 0.45 + 0.095),
            0.044,
            "main",
            segs=6,
        )
        body.cone(
            (0.135 * side, hy + 0.01, hz - 0.025),
            (0.238 * side, hy + 0.055, hz - 0.040),
            0.050,
            "main",
            segs=6,
        )
        # Bold black oni brow lightning band above eyes
        L.curved_blade(
            body,
            (0.0, hy - head_r[1] * 0.72, hz + head_r[2] * 0.64),
            (0.062 * side, hy - head_r[1] * 0.46, hz + head_r[2] * 0.88),
            (0.125 * side, hy - 0.01, hz + head_r[2] * 0.98),
            0.036,
            0.038,
            0.015,
            "dark",
            "dark",
            up_hint=Vector((0, -1, 0.5)),
        )
    # Single neat swept crown ridge spike in back center
    body.cone((0.0, hy + 0.055, hz + head_r[2] * 0.76), (0.0, hy + 0.14, hz + head_r[2] * 0.76 + 0.12), 0.042, "main", segs=6)

    # Athletic broad-shouldered amber-yellow torso
    body.tag = "body"
    hip_z, top_z = 0.26, 0.72
    segs = 18
    eb_sec = core.Sec(
        [
            (hip_z - 0.06, 0.03, 0.20, 0.19, 0.21),
            (hip_z + 0.06, 0.02, 0.278, 0.252, 0.262),
            (hip_z + 0.18, 0.00, 0.298, 0.265, 0.268),
            (hip_z + 0.30, -0.01, 0.302, 0.248, 0.250),
            (top_z - 0.10, -0.03, 0.258, 0.208, 0.212),
            (top_z - 0.03, -0.06, 0.158, 0.134, 0.144),
            (top_z, -0.06, 0.104, 0.096, 0.102),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], "main", cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.06, top_z - 0.02), 0.118, 0.106, head_c, (1, 1, 1), "main", head_r=head_r)

    # Crisp symmetric black lightning bolt stripes on front & back torso
    for front_flag in (True, False):
        center_v = [
            (0.0, 0.670),
            (0.072, 0.595),
            (0.022, 0.530),
            (0.096, 0.452),
            (0.0, 0.355),
            (-0.096, 0.452),
            (-0.022, 0.530),
            (-0.072, 0.595),
        ]
        L.b5b_electa_bolt(body, eb_sec, center_v, front_flag, 0.017)
        for side in (1, -1):
            upper_stripe = [(0.11 * side, 0.668), (0.23 * side, 0.630), (0.165 * side, 0.558), (0.26 * side, 0.520), (0.12 * side, 0.585)]
            lower_stripe = [(0.09 * side, 0.428), (0.23 * side, 0.396), (0.155 * side, 0.326), (0.24 * side, 0.286), (0.08 * side, 0.342)]
            L.b5b_electa_bolt(body, eb_sec, upper_stripe, front_flag, 0.017)
            L.b5b_electa_bolt(body, eb_sec, lower_stripe, front_flag, 0.017)

    # Athletic muscular striped arms + clawed fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.238 * side, 0.0, 0.63), 0.106, 0.098, 0.096, "main", segs=10, rings=6)
        body.tag = tag
        sh = Vector((0.228 * side, 0.0, 0.63))
        el = Vector((0.408 * side, -0.07, 0.50))
        wr = Vector((0.358 * side, -0.25, 0.43))
        body.sphere(sh, 0.094, 0.088, 0.086, "main", segs=10, rings=6)
        body.cone(sh + Vector((0.03 * side, 0.0, 0.05)), sh + Vector((0.15 * side, 0.03, 0.13)), 0.044, "main", segs=6)
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.080, 0.078), (0.070, 0.068), (0.064, 0.062)],
            segs=10,
            samples=4,
            pal_fn=L.b5b_electa_chevron(10, 4),
            cap_start="main",
            cap_end="main",
        )
        body.sphere(el, 0.074, 0.072, 0.070, "main", segs=8, rings=5)
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.05)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.070, "main", "horn", fingers=3)

    # Thick striped legs + 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx_ = 0.168 * side
        body.sphere((hx_ * 0.92, 0.0, hip_z + 0.01), 0.102, 0.102, 0.096, "main", segs=10, rings=5)
        L.catmull_tube(
            body,
            [(hx_ * 0.92, 0.0, hip_z), (hx_ * 1.08, -0.03, 0.15), (hx_ * 1.04, -0.03, 0.07)],
            [(0.098, 0.100), (0.082, 0.084), (0.068, 0.072)],
            segs=10,
            samples=4,
            pal_fn=L.b5b_electa_chevron(10, 4, 1),
            cap_start="main",
            cap_end="main",
        )
        L.arched_paw(body, hx_ * 1.04, -0.06, 0.0, 0.154, 0.196, 0.064, "main", pal_claw="horn", claw_count=3, claw_len=0.064, claw_r=0.017)

    # Long bold striped tiger tail ending in a crisp lightning tuft
    body.tag = "tail"
    body.sphere((0.0, 0.20, 0.30), 0.080, 0.076, 0.072, "main", segs=8, rings=4)
    L.catmull_tube(
        body,
        [(0.0, 0.20, 0.30), (0.0, 0.44, 0.28), (0.0, 0.66, 0.41), (0.0, 0.74, 0.62), (0.0, 0.64, 0.82)],
        [(0.074, 0.070), (0.060, 0.058), (0.052, 0.050), (0.044, 0.042), (0.030, 0.030)],
        segs=10,
        samples=4,
        pal_fn=lambda k, _i: "dark" if k % 3 == 1 else "main",
        cap_start="main",
        cap_end="dark",
    )
    body.cone((0.0, 0.64, 0.82), (0.055, 0.56, 0.98), 0.044, "main", segs=5)
    body.cone((0.0, 0.64, 0.82), (-0.050, 0.72, 0.95), 0.036, "dark", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.30), (0.0, 0.74, 0.62)),
        ("Arm.L", "Body", (0.228, 0.0, 0.63), (0.358, -0.29, 0.43)),
        ("Arm.R", "Body", (-0.228, 0.0, 0.63), (-0.358, -0.29, 0.43)),
        ("Leg.L", "Root", (0.168, 0.0, hip_z), (0.17, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.168, 0.0, hip_z), (-0.17, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_v23(spec: dict):
    """Chubby pear-bodied rosy-pink dinosaur-lizard matching Gen-1 Lickitung:
    crisp 16-seg faceted pear torso with flush symmetric cream curved belly chevrons,
    smoothly bridged round head framing Joe's face, iconic long downward-curling glossy
    pink tongue emerging cleanly below the chin, chubby clawed arms, stout white-clawed
    legs, and a thick curved cream-banded chameleon tail (~2,800-3,400 crisp tris).
    """
    head_c = (0.0, -0.075, 0.725)
    head_r = (0.195, 0.180, 0.158)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#f29ab4",
            "dark": "#cf6c8b",
            "tongue": "#ee5886",
            "tongue_dk": "#cc3b6a",
            "hi": "#f9e7b8",
            "horn": "#f6f2e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.75),
    )

    # Smooth-macro chubby pear torso in crisp 16-seg flat-shaded facets
    body.tag = "body"
    hip_z, top_z = 0.19, 0.61
    segs = 16
    lk_sec = core.Sec(
        [
            (hip_z - 0.05, 0.030, 0.275, 0.255, 0.275),
            (hip_z + 0.05, 0.015, 0.365, 0.340, 0.355),
            (hip_z + 0.15, 0.002, 0.395, 0.365, 0.375),
            (hip_z + 0.25, -0.008, 0.362, 0.332, 0.345),
            (hip_z + 0.33, -0.022, 0.292, 0.268, 0.278),
            (top_z, -0.052, 0.192, 0.175, 0.185),
        ],
        pf=0.94,
        pb=1.0,
    )
    lk_rings = [lk_sec.ring(z, segs) for z in lk_sec.z]
    body.loft(lk_rings, "main", cap_start="main", cap_end="main")

    # Strictly symmetric flush cream curved belly chevrons hugging the actual Sec surface
    with L.mat_slot(body, "matte"):
        for z_c, half_w, drop, half_h in (
            (0.495, 0.175, 0.036, 0.020),
            (0.385, 0.235, 0.044, 0.024),
            (0.275, 0.215, 0.038, 0.022),
        ):
            arc_pts = []
            arc_rads = []
            samples_u = (-1.0, -0.66, -0.33, 0.0, 0.33, 0.66, 1.0)
            for idx_u, u in enumerate(samples_u):
                x_u = u * half_w
                z_u = z_c - (1.0 - abs(u)) * drop
                cy_z, rx_z, ryf_z, _ = lk_sec.at(z_u)
                nx = min(0.94, abs(x_u) / max(0.05, rx_z))
                p = lk_sec.pf
                s_term = (max(0.02, 1.0 - (nx ** (1.0 / p)) ** 2)) ** p
                y_surf = cy_z - ryf_z * s_term
                arc_pts.append((x_u, y_surf - 0.010, z_u))
                w_fac = 0.55 if idx_u in (0, len(samples_u) - 1) else (0.95 if idx_u in (1, len(samples_u) - 2) else 1.05)
                arc_rads.append((half_h * w_fac, half_h * 0.65 * w_fac))
            L.catmull_tube(
                body,
                arc_pts,
                arc_rads,
                segs=6,
                samples=1,
                pal_fn="hi",
                cap_start="hi",
                cap_end="hi",
            )

    # Broad plush neck collar seamlessly connecting pear shoulders to round head
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.03), 0.188, 0.172, head_c, (1, 1, 1), "main", head_r=head_r)

    # Iconic long glossy curling pink tongue sweeping cleanly down-and-forward below Joe's chin
    # Curved downward & slightly to the side (Gen-1 art silhouette) so cream belly stays visible!
    with L.mat_slot(body, "gloss"):
        body.tag = "head"
        tongue_pts = [
            Vector((0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.76)),
            Vector((-0.015, head_c[1] - 0.255, 0.525)),
            Vector((-0.055, head_c[1] - 0.380, 0.395)),
            Vector((-0.105, head_c[1] - 0.445, 0.245)),
            Vector((-0.135, head_c[1] - 0.420, 0.135)),
            Vector((-0.110, head_c[1] - 0.355, 0.115)),
        ]
        tongue_rads = [
            (0.072, 0.024),
            (0.092, 0.028),
            (0.102, 0.030),
            (0.096, 0.028),
            (0.080, 0.024),
            (0.056, 0.020),
        ]
        L.catmull_tube(
            body,
            tongue_pts,
            tongue_rads,
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "tongue_dk" if i in (0, 5) else "tongue",
            cap_start="tongue",
            cap_end="tongue",
        )
        body.sphere(tongue_pts[-1], 0.064, 0.048, 0.026, "tongue", segs=8, rings=5)

    # Chubby waving arms cleanly seated in shoulder sockets with 3 white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.315 * side, -0.02, 0.47))
        body.sphere(sh, 0.096, 0.092, 0.090, "main", segs=10, rings=6)
        body.tag = tag
        el = Vector((0.435 * side, -0.10, 0.41))
        wr = Vector((0.445 * side, -0.21, 0.37))
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.084, 0.080), (0.068, 0.065), (0.056, 0.054)],
            segs=8,
            samples=1,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sculpted_claw_hand(
            wr,
            Vector((0.25 * side, -0.95, -0.15)).normalized(),
            Vector((0, 0, 1)),
            Vector((side, 0, 0)),
            0.054,
            "main",
            "horn",
            fingers=3,
        )

    # Stout chunky thighs + wide grounded feet with cream soles/claws
    hip_x = 0.205
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((hip_x * 0.85 * side, 0.015, hip_z + 0.02), 0.115, 0.115, 0.110, "main", segs=10, rings=6)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z,
            0.092,
            0.072,
            "main",
            "main",
            pal_claw="horn",
            claw_count=3,
            foot_size=(0.145, 0.188, 0.064),
        )

    # Massive thick muscular pink lizard tail curving smoothly upward with 2 symmetric cream bands
    body.tag = "tail"
    L.catmull_tube(
        body,
        [
            (0.0, 0.22, 0.24),
            (0.04, 0.50, 0.26),
            (0.10, 0.74, 0.40),
            (0.11, 0.80, 0.58),
            (0.07, 0.70, 0.70),
        ],
        [(0.225, 0.205), (0.172, 0.160), (0.118, 0.112), (0.072, 0.068), (0.036, 0.034)],
        segs=10,
        samples=2,
        pal_fn=lambda k, _i: "hi" if k in (2, 5) else "main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.24), (0.10, 0.78, 0.52)),
        ("Arm.L", "Body", (0.315, -0.02, 0.47), (0.445, -0.21, 0.37)),
        ("Arm.R", "Body", (-0.315, -0.02, 0.47), (-0.445, -0.21, 0.37)),
        ("Leg.L", "Root", (hip_x, 0.0, hip_z), (hip_x, -0.04, 0.02)),
        ("Leg.R", "Root", (-hip_x, 0.0, hip_z), (-hip_x, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.18, 0.64))


def build_hitmonchan_v23(spec: dict):
    """Bold 5-point radial spiked warm-tan crown crest, multi-tiered armored shoulder pauldrons,
    fitted pleated lavender boxing tunic/kilt with sash belt, HUGE bright crimson padded boxing
    gloves with white wrist wraps, and laced boxing boots.
    """
    head_c = (0.0, -0.07, 0.87)
    head_r = (0.155, 0.148, 0.135)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "lav": "#cbc2dc",
            "lav_dk": "#9b8eb5",
            "tan": "#b59c87",
            "tan_dk": "#8b7461",
            "belt": "#1e2432",
            "glove": "#dc2626",
            "glove_dk": "#991b1b",
            "lace": "#f6f3fa",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="tan",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    # Compact sculpted Gen-1 Hitmonchan 5-fin swept-back bony crown-plate helmet crest (NO pineapple sticks!)
    body.tag = "head"
    for ang_deg, h_p, w_b in ((-62, 0.135, 0.088), (-31, 0.175, 0.094), (0, 0.195, 0.098), (31, 0.175, 0.094), (62, 0.135, 0.088)):
        a = math.radians(ang_deg)
        sx = math.sin(a)
        b = (sx * 0.068, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.42)
        m = (sx * 0.135, head_c[1] + 0.060, head_c[2] + head_r[2] * 0.62 + h_p * 0.54)
        t = (
            sx * 0.205,
            head_c[1] + 0.115,
            head_c[2] + head_r[2] * 0.62 + h_p,
        )
        L.curved_blade(
            body,
            b,
            m,
            t,
            w_b,
            w_b * 0.92,
            0.056,
            "tan",
            "tan_dk",
            up_hint=Vector((0, 1, 0.25)),
        )
    # Sculpted rear crown ridge fusing all 5 helmet fins solidly into the skull
    body.sphere((0.0, head_c[1] + 0.062, head_c[2] + 0.082), 0.155, 0.125, 0.110, "tan_dk", segs=10, rings=5)

    # Sleek fitted lavender boxing tunic + crisp dark waist sash belt + cleanly pleated boxer kilt!
    body.tag = "body"
    hip_z, top_z = 0.35, 0.72
    tunic = core.Sec(
        [
            (hip_z - 0.14, 0.02, 0.278, 0.246, 0.256),
            (hip_z - 0.03, 0.015, 0.208, 0.186, 0.196),
            (hip_z + 0.04, 0.01, 0.146, 0.134, 0.144),
            (hip_z + 0.10, 0.005, 0.160, 0.146, 0.156),
            (hip_z + 0.20, 0.00, 0.228, 0.190, 0.200),
            (top_z - 0.05, -0.02, 0.232, 0.188, 0.198),
            (top_z, -0.05, 0.114, 0.102, 0.112),
        ],
        pf=0.90,
        pb=1.0,
    )
    t_rings = [tunic.ring(z, 24) for z in tunic.z]
    for i, v in enumerate(t_rings[0]):
        fl = 1.15 if i % 2 == 0 else 0.87
        v.x *= fl
        v.y *= fl
    for i, v in enumerate(t_rings[1]):
        fl = 1.07 if i % 2 == 0 else 0.93
        v.x *= fl
        v.y *= fl
    with L.mat_slot(body, "matte"):
        body.loft(
            t_rings,
            lambda k, i: "belt" if k == 2 else ("lav_dk" if (k in (0, 1) and ((i if i < 12 else (23 - i)) % 2 == 1)) else "lav"),
            cap_start="lav_dk",
            cap_end="lav",
        )
    # Sculpted dark belt buckle accent at center waist
    body.sphere((0.0, -0.142, hip_z + 0.04), 0.046, 0.026, 0.034, "belt", segs=8, rings=4)
    L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.105, 0.098, head_c, (1, 1, 1), "tan", head_r=head_r)

    # Contoured curved layered shoulder armor pauldrons + tight boxing guard + HUGE crimson gloves!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        # Rounded contoured lavender shoulder armor cap + curved secondary layer hugging the deltoid!
        body.sphere((0.22 * side, -0.01, 0.69), 0.118, 0.112, 0.072, "lav", segs=10, rings=6)
        body.sphere((0.28 * side, -0.01, 0.64), 0.110, 0.106, 0.062, "lav_dk", segs=10, rings=5)
        body.sphere((0.32 * side, -0.01, 0.59), 0.088, 0.088, 0.048, "lav", segs=9, rings=5)

        body.tag = tag
        sh = Vector((0.21 * side, -0.01, 0.64))
        el = Vector((0.33 * side, -0.17, 0.52))
        wr = Vector((0.23 * side, -0.39, 0.67))
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.062, 0.060), (0.056, 0.054), (0.052, 0.050)],
            segs=8,
            samples=2,
            pal_fn="tan",
            cap_start="tan",
            cap_end="lace",
        )
        # Crisp white boxing wrist-tape cuff wrap
        body.sphere(wr + Vector((0.0, -0.012, 0.0)), 0.068, 0.064, 0.066, "lace", segs=10, rings=5)
        # HUGE gleaming bright crimson-red padded boxing glove with distinct padded thumb!
        with L.mat_slot(body, "gloss"):
            gc = wr + Vector((0.0, -0.092, 0.024))
            body.sphere(gc, 0.146, 0.166, 0.136, "glove", segs=14, rings=9)
            body.sphere(gc + Vector((0.0, 0.046, -0.018)), 0.120, 0.112, 0.110, "glove_dk", segs=12, rings=6)
            body.sphere(gc + Vector((-0.100 * side, 0.016, 0.044)), 0.066, 0.080, 0.060, "glove", segs=10, rings=6)

    # Athletic warm-tan boxer legs + crisp lavender & crimson laced boxing boots!
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        L.biped_leg(body, side, tag, 0.142, hip_z - 0.01, 0.064, 0.048, "tan", "lav", claw_count=0, foot_size=(0.125, 0.185, 0.064))
        body.tag = tag
        # High-top lavender boxing boot collar + crimson ankle band + crisp white boot laces
        body.sphere((0.142 * side, -0.018, 0.110), 0.064, 0.066, 0.054, "lav", segs=10, rings=5)
        body.sphere((0.142 * side, -0.018, 0.145), 0.060, 0.062, 0.024, "glove", segs=10, rings=4)
        body.sphere((0.142 * side, -0.072, 0.088), 0.028, 0.018, 0.042, "lace", segs=6, rings=4)
        # Crimson toe-cap accent on boot front
        body.sphere((0.142 * side, -0.148, 0.036), 0.058, 0.052, 0.034, "glove_dk", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.36), (0.0, 0.30, 0.36)),
        ("Arm.L", "Body", (0.21, -0.01, 0.64), (0.25, -0.38, 0.64)),
        ("Arm.R", "Body", (-0.21, -0.01, 0.64), (-0.25, -0.38, 0.64)),
        ("Leg.L", "Root", (0.142, 0.0, hip_z - 0.01), (0.142, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.142, 0.0, hip_z - 0.01), (-0.142, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


V23_B5_BUILDERS = {
    "chanseyjoe": build_chansey_v23,
    "electabuzzjoe": build_electabuzz_v23,
    "lickitungjoe": build_lickitung_v23,
    "hitmonchanjoe": build_hitmonchan_v23,
}
