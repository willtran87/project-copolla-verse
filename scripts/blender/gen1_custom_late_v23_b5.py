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
    """Athletic broad-shouldered bright-yellow Gen-1 Electabuzz thunder-oni:
    muscular V-tapered torso with beveled symmetric jet-black lightning-bolt stripes,
    deeply rooted twin antenna-horns with solid rounded bulbs, spiky yellow cheek-tufts,
    striped muscular arms with 5-fingered clawed hands, and bushy-tipped striped tail.
    """
    head_c = (0.0, -0.075, 0.875)
    head_r = (0.172, 0.156, 0.144)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "eb_gold": "#f4c225",
            "eb_bright": "#fde047",
            "eb_amber": "#d79e16",
            "eb_jet": "#1a1a22",
            "eb_claw": "#f4efe4",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="eb_gold",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )
    hx, hy, hz = head_c

    def _surf_bolt(sec, pts_xz: list[tuple[float, float]], front: bool, out: float = 0.017, sink: float = 0.005):
        """Beveled jet-black lightning-bolt relief hugging the curved torso surface along true outward normals."""
        path = []
        n = len(pts_xz)
        for i in range(n):
            a, b = Vector(pts_xz[i]), Vector(pts_xz[(i + 1) % n])
            for k in range(4):
                q = a.lerp(b, k / 4.0)
                path.append((q.x, q.y))
        pts3 = []
        for x, z in path:
            y = L.b5b_electa_surf_y(sec, x, z, front, grow=-sink)
            pts3.append((x, y, z))

        def _norm_thick(p: Vector) -> Vector:
            cy, _rx, _ryf, _ryb = sec.at(p.z, 0.0)
            v_out = Vector((p.x, p.y - cy, 0.0))
            if v_out.length < 1e-5:
                v_out = Vector((0.0, -1.0 if front else 1.0, 0.0))
            else:
                v_out.normalize()
            return v_out * out

        body.bevel_plate(pts3, _norm_thick, "eb_jet", "eb_jet", "eb_jet", bevel=0.14)

    def _oni_claw_hand(wrist: Vector, fwd: Vector, up: Vector, side_v: Vector, rad: float):
        """Expressive muscular 5-fingered clawed hand (4 fanned fingers + 1 opposable thumb)."""
        palm_u = up.cross(fwd)
        if palm_u.length < 1e-5:
            palm_u = Vector((1.0, 0.0, 0.0)).cross(fwd)
        palm_u.normalize()
        palm_v = fwd.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(wrist, palm_u, palm_v, rad * 0.78, rad * 0.58, 8),
            core.axis_ring(wrist + fwd * (rad * 0.55), palm_u, palm_v, rad * 1.12, rad * 0.72, 8),
            core.axis_ring(wrist + fwd * (rad * 1.10), palm_u, palm_v, rad * 1.02, rad * 0.56, 8),
        ]
        body.loft(palm_rings, "eb_gold", closed=True, cap_start="eb_gold", cap_end="eb_gold")
        # 4 articulated curled clawed fingers fanned across knuckle ridge
        for i in range(4):
            u_f = (i / 3.0 - 0.5) * 2.0
            kn = wrist + fwd * (rad * 1.04) + side_v * (u_f * rad * 0.76) + up * (rad * 0.08)
            mid = kn + fwd * (rad * 0.50) + side_v * (u_f * rad * 0.18) + up * (rad * 0.10)
            cb = mid + fwd * (rad * 0.34) - up * (rad * 0.14)
            ct = cb + fwd * (rad * 0.56) - up * (rad * 0.34)
            body.limb([(kn, rad * 0.22), (mid, rad * 0.18), (cb, rad * 0.15)], "eb_gold", segs=6, cap_start="eb_gold", up_hint=up, smooth_path=False)
            body.cone(cb, ct, rad * 0.15, "eb_claw", segs=6, up_hint=up)
        # Opposable inner clawed thumb
        th_kn = wrist + fwd * (rad * 0.56) - side_v * (rad * 0.88) - up * (rad * 0.10)
        th_mid = th_kn + fwd * (rad * 0.38) - side_v * (rad * 0.34) - up * (rad * 0.14)
        th_cb = th_mid + fwd * (rad * 0.26) - side_v * (rad * 0.14) - up * (rad * 0.08)
        th_ct = th_cb + fwd * (rad * 0.44) + side_v * (rad * 0.12) - up * (rad * 0.18)
        body.limb([(th_kn, rad * 0.24), (th_mid, rad * 0.20), (th_cb, rad * 0.16)], "eb_gold", segs=6, cap_start="eb_gold", up_hint=up, smooth_path=False)
        body.cone(th_cb, th_ct, rad * 0.16, "eb_claw", segs=6, up_hint=up)

    # Head: deeply rooted twin antenna-horns with solid bulbs, spiky yellow cheek-tufts, and oni brow
    body.tag = "head"
    for side in (1, -1):
        # Deeply embedded antenna socket inside skull + curved black horn + collar + solid rounded bulb
        ant_root = (0.056 * side, hy + 0.014, hz + head_r[2] * 0.54)
        ant_mid = (0.114 * side, hy + 0.030, hz + head_r[2] * 0.82 + 0.105)
        ant_tip_z = hz + head_r[2] * 0.84 + 0.215
        ant_tip = (0.146 * side, hy + 0.048, ant_tip_z)
        body.sphere(ant_root, 0.046, 0.046, 0.044, "eb_jet", segs=10, rings=6)
        L.catmull_tube(
            body,
            [ant_root, ant_mid, ant_tip],
            [(0.032, 0.032), (0.025, 0.025), (0.022, 0.022)],
            segs=10,
            samples=4,
            pal_fn="eb_jet",
            cap_start="eb_jet",
            cap_end="eb_jet",
        )
        # Solidly overlapping electric-gold collar & rounded jet-black antenna bulb (zero floating!)
        body.sphere((0.142 * side, hy + 0.046, ant_tip_z - 0.022), 0.033, 0.033, 0.020, "eb_bright", segs=10, rings=5)
        body.sphere((0.148 * side, hy + 0.049, ant_tip_z + 0.018), 0.055, 0.055, 0.056, "eb_jet", segs=12, rings=8)

        # Feline ear tuft rooted deep inside upper-side skull
        body.cone(
            (0.095 * side, hy + 0.025, hz + head_r[2] * 0.42),
            (0.242 * side, hy + 0.085, hz + head_r[2] * 0.42 + 0.105),
            0.050,
            "eb_gold",
            segs=7,
        )
        # Twin spiky electric yellow cheek-tufts flaring cleanly from cheek mass
        body.cone(
            (0.112 * side, hy + 0.005, hz - 0.015),
            (0.268 * side, hy + 0.048, hz + 0.018),
            0.048,
            "eb_gold",
            segs=6,
        )
        body.cone(
            (0.110 * side, hy + 0.010, hz - 0.042),
            (0.248 * side, hy + 0.056, hz - 0.064),
            0.044,
            "eb_amber",
            segs=6,
        )
        # Swept top-lateral temple tuft
        body.cone(
            (0.078 * side, hy + 0.036, hz + head_r[2] * 0.56),
            (0.172 * side, hy + 0.105, hz + head_r[2] * 0.56 + 0.085),
            0.038,
            "eb_gold",
            segs=6,
        )
        # Bold jagged black oni brow lightning ridge cleanly above Joe's eyes
        L.curved_blade(
            body,
            (0.0, hy - head_r[1] * 0.76, hz + head_r[2] * 0.62),
            (0.068 * side, hy - head_r[1] * 0.52, hz + head_r[2] * 0.86),
            (0.138 * side, hy - 0.02, hz + head_r[2] * 0.94),
            0.038,
            0.042,
            0.016,
            "eb_jet",
            "eb_jet",
            up_hint=Vector((0, -1, 0.5)),
        )
    # Neat twin-peaked swept crown ridge at back-center of skull
    body.cone((0.0, hy + 0.045, hz + head_r[2] * 0.58), (0.0, hy + 0.135, hz + head_r[2] * 0.58 + 0.125), 0.046, "eb_gold", segs=6)

    # Athletic broad-shouldered muscular torso (24-seg, 11-ring faceted V-taper!)
    body.tag = "body"
    hip_z, top_z = 0.25, 0.74
    segs = 24
    # Broad-shouldered athletic muscular torso (chest fullness baked directly into Sec so stripes stay crisp!)
    eb_sec = core.Sec(
        [
            (hip_z - 0.05, 0.030, 0.195, 0.180, 0.200),
            (hip_z + 0.02, 0.020, 0.242, 0.220, 0.236),
            (hip_z + 0.09, 0.010, 0.238, 0.214, 0.228),
            (hip_z + 0.16, 0.004, 0.232, 0.206, 0.218),
            (hip_z + 0.23, -0.004, 0.262, 0.230, 0.230),
            (hip_z + 0.30, -0.012, 0.294, 0.256, 0.242),
            (hip_z + 0.37, -0.020, 0.308, 0.260, 0.242),
            (hip_z + 0.43, -0.030, 0.280, 0.228, 0.218),
            (top_z - 0.04, -0.046, 0.205, 0.172, 0.174),
            (top_z - 0.01, -0.058, 0.148, 0.132, 0.136),
            (top_z + 0.01, -0.064, 0.112, 0.104, 0.108),
        ],
        pf=0.92,
        pb=1.02,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], "eb_gold", closed=True, cap_start="eb_amber", cap_end="eb_gold")
    L.neck_bridge(body, (0.0, -0.062, top_z - 0.01), 0.120, 0.108, head_c, (1, 1, 1), "eb_gold", head_r=head_r)

    # Bold, crisp, strictly L/R symmetric jagged jet-black lightning-bolt stripes on front & back torso
    for front_flag in (True, False):
        # Iconic center chest lightning V-bolt / thunder crest
        center_v = [
            (0.0, 0.692),
            (0.082, 0.618),
            (0.032, 0.558),
            (0.110, 0.468),
            (0.0, 0.362),
            (-0.110, 0.468),
            (-0.032, 0.558),
            (-0.082, 0.618),
        ]
        _surf_bolt(eb_sec, center_v, front_flag, out=0.018, sink=0.005)
        for side in (1, -1):
            # Upper shoulder-to-rib jagged lightning bolt
            upper_stripe = [
                (0.108 * side, 0.694),
                (0.246 * side, 0.640),
                (0.172 * side, 0.574),
                (0.276 * side, 0.520),
                (0.188 * side, 0.542),
                (0.130 * side, 0.606),
            ]
            # Lower rib-to-hip jagged lightning bolt
            lower_stripe = [
                (0.095 * side, 0.436),
                (0.232 * side, 0.400),
                (0.154 * side, 0.336),
                (0.220 * side, 0.290),
                (0.088 * side, 0.348),
            ]
            _surf_bolt(eb_sec, upper_stripe, front_flag, out=0.017, sink=0.005)
            _surf_bolt(eb_sec, lower_stripe, front_flag, out=0.017, sink=0.005)

    # Broad muscular striped arms + shoulder lightning tufts + expressive 5-fingered clawed hands
    def _stripe_limb_pal(segs_n: int, band_len: int = 3, shift: int = 0):
        def _pal(k: int, i: int) -> str:
            j = core.ring_sym_dist(i, segs_n)
            v_off = 1 if j >= segs_n // 4 else 0
            return "eb_jet" if (k + v_off + shift) % band_len == 1 else "eb_gold"
        return _pal

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.262 * side, -0.01, 0.625), 0.118, 0.106, 0.106, "eb_gold", segs=12, rings=7)
        body.tag = tag
        sh = Vector((0.256 * side, -0.01, 0.625))
        el = Vector((0.436 * side, -0.08, 0.495))
        wr = Vector((0.378 * side, -0.26, 0.425))
        body.sphere(sh, 0.104, 0.096, 0.094, "eb_gold", segs=12, rings=7)
        # Twin spiky shoulder fur tufts
        body.cone(sh + Vector((0.02 * side, 0.0, 0.05)), sh + Vector((0.15 * side, 0.03, 0.145)), 0.048, "eb_gold", segs=6)
        body.cone(sh + Vector((0.04 * side, 0.02, 0.03)), sh + Vector((0.17 * side, 0.05, 0.085)), 0.038, "eb_amber", segs=6)
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.090, 0.086), (0.076, 0.074), (0.068, 0.066)],
            segs=12,
            samples=5,
            pal_fn=_stripe_limb_pal(12, band_len=3, shift=0),
            cap_start="eb_gold",
            cap_end="eb_gold",
        )
        body.sphere(el, 0.078, 0.076, 0.074, "eb_gold", segs=10, rings=6)
        _oni_claw_hand(wr, Vector((0.0, -1.0, 0.06)).normalized(), Vector((0.0, 0.0, 1.0)), Vector((float(side), 0.0, 0.0)), 0.068)

    # Thick muscular striped legs + 3-clawed grounded oni feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx_ = 0.168 * side
        body.sphere((hx_ * 0.90, 0.0, hip_z + 0.02), 0.112, 0.110, 0.104, "eb_gold", segs=12, rings=6)
        L.catmull_tube(
            body,
            [(hx_ * 0.90, 0.0, hip_z), (hx_ * 1.06, -0.025, 0.155), (hx_ * 1.04, -0.035, 0.068)],
            [(0.106, 0.108), (0.088, 0.090), (0.072, 0.074)],
            segs=12,
            samples=5,
            pal_fn=_stripe_limb_pal(12, band_len=3, shift=1),
            cap_start="eb_gold",
            cap_end="eb_gold",
        )
        L.arched_paw(body, hx_ * 1.04, -0.06, 0.0, 0.156, 0.200, 0.064, "eb_gold", pal_claw="eb_claw", claw_count=3, claw_len=0.064, claw_r=0.017)

    # Long sweeping black-and-yellow striped feline thunder tail with bushy tufted tip
    body.tag = "tail"
    body.sphere((0.0, 0.19, 0.29), 0.086, 0.082, 0.078, "eb_gold", segs=10, rings=5)
    L.catmull_tube(
        body,
        [(0.0, 0.19, 0.29), (0.0, 0.44, 0.26), (0.0, 0.68, 0.41), (0.0, 0.77, 0.64), (0.0, 0.65, 0.85)],
        [(0.078, 0.074), (0.064, 0.062), (0.056, 0.054), (0.048, 0.046), (0.036, 0.036)],
        segs=12,
        samples=5,
        pal_fn=lambda k, _i: "eb_jet" if (k // 2) % 2 == 1 else "eb_gold",
        cap_start="eb_gold",
        cap_end="eb_jet",
    )
    # Bushy multi-pronged lightning fur-plume tail tip
    tip_c = Vector((0.0, 0.65, 0.85))
    body.sphere(tip_c, 0.054, 0.054, 0.054, "eb_jet", segs=10, rings=6)
    for dx_t, dy_t, dz_t, r_t, p_t in (
        (0.0, -0.08, 0.18, 0.048, "eb_gold"),
        (0.075, -0.03, 0.13, 0.040, "eb_gold"),
        (-0.075, -0.03, 0.13, 0.040, "eb_gold"),
        (0.0, 0.09, 0.14, 0.042, "eb_jet"),
    ):
        body.cone(tip_c, tip_c + Vector((dx_t, dy_t, dz_t)), r_t, p_t, segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.19, 0.29), (0.0, 0.77, 0.64)),
        ("Arm.L", "Body", (0.256, -0.01, 0.625), (0.378, -0.29, 0.425)),
        ("Arm.R", "Body", (-0.256, -0.01, 0.625), (-0.378, -0.29, 0.425)),
        ("Leg.L", "Root", (0.168, 0.0, hip_z), (0.17, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.168, 0.0, hip_z), (-0.17, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_v23(spec: dict):
    """Plump upright rosy-pink Gen-1 Lickitung:
    smooth 32-seg faceted pear torso with flush symmetric curved creamy-yellow chevron belly
    markings, seamless neck framing Joe's face, grand plump curling glossy magenta-pink tongue
    sweeping forward & upward, lively 3-clawed arms & feet, and thick cream-banded tail.
    """
    head_c = (0.0, -0.070, 0.720)
    head_r = (0.212, 0.194, 0.172)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tongue_dk": "#c23464",
            "tongue_hi": "#ff7aa8",
            "cream_band": "#faecc6",
            "pink_dk": "#d46a8a",
            "claw_ivory": "#f6f2e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Plump pear-shaped rosy-pink torso seamlessly meeting head base with flush curved chevron markings
    body.tag = "body"
    hip_z, top_z = 0.18, 0.66
    segs = 32
    lk_sec = core.Sec(
        [
            (hip_z - 0.05, 0.032, 0.275, 0.256, 0.275),
            (hip_z + 0.02, 0.020, 0.365, 0.340, 0.356),
            (hip_z + 0.06, 0.014, 0.398, 0.372, 0.386),
            (hip_z + 0.10, 0.008, 0.412, 0.386, 0.396),
            (hip_z + 0.14, 0.002, 0.416, 0.390, 0.398),
            (hip_z + 0.18, -0.003, 0.408, 0.380, 0.390),
            (hip_z + 0.22, -0.008, 0.392, 0.364, 0.374),
            (hip_z + 0.26, -0.014, 0.370, 0.342, 0.352),
            (hip_z + 0.30, -0.020, 0.344, 0.316, 0.326),
            (hip_z + 0.34, -0.026, 0.312, 0.286, 0.296),
            (hip_z + 0.38, -0.034, 0.278, 0.254, 0.264),
            (hip_z + 0.42, -0.044, 0.240, 0.220, 0.230),
            (hip_z + 0.45, -0.054, 0.204, 0.188, 0.198),
            (top_z, -0.064, 0.172, 0.158, 0.168),
        ],
        pf=0.94,
        pb=1.0,
    )
    lk_rings = [lk_sec.ring(z, segs) for z in lk_sec.z]
    # Bold, strictly symmetric curved U-chest crescent + V/W chevron belly contours (zero crossing!)
    dip_weights = (0.0, 0.024, 0.048, 0.068, 0.076, 0.076, 0.072, 0.068, 0.064, 0.060, 0.056, 0.040, 0.020, 0.0)
    for k_ring, dip in enumerate(dip_weights):
        if dip <= 0.0:
            continue
        for i, v in enumerate(lk_rings[k_ring]):
            th = 2.0 * math.pi * i / segs
            th_s = th if th <= math.pi else th - 2.0 * math.pi
            front_cos = max(0.0, math.cos(th)) ** 1.35
            v_shape = max(0.0, 1.0 - abs(th_s) / (math.pi * 0.40))
            if k_ring <= 7:
                # Crisp symmetric W-chevron on lower belly (arches at center, dips at front-flanks)
                w_wave = math.cos(4.0 * th_s) * max(0.0, math.cos(th))
                v.z += dip * (0.55 * w_wave - 0.35 * (v_shape ** 1.15))
            else:
                # Graceful curved U-crescent on upper chest
                v.z -= dip * (0.50 * front_cos + 0.50 * (v_shape ** 1.1))

    front_crescent = core.ring_front_set(segs, 4)
    front_chev_mid = core.ring_front_set(segs, 4)
    front_chev_low = core.ring_front_set(segs, 3)

    def lick_torso_pal(k: int, i: int) -> str:
        # Flush symmetric curved creamy-yellow crescent & chevron belly markings
        if k == 10 and i in front_crescent:
            return "cream_band"
        if k == 6 and i in front_chev_mid:
            return "cream_band"
        if k == 2 and i in front_chev_low:
            return "cream_band"
        return "main"

    body.loft(lk_rings, lick_torso_pal, closed=True, cap_start="pink_dk", cap_end="main")

    # Smooth plush neck seamlessly connecting upper shoulders into broad skull base
    L.neck_bridge(body, (0.0, -0.060, top_z - 0.04), 0.172, 0.158, head_c, (1, 1, 1), "main", segs=16, head_r=head_r)

    # Grand, plump, playfully curling magenta-pink tongue emerging cleanly below Joe's chin
    # and swooping boldly forward & upward (zero face/torso clipping, clear of lower belly chevrons!)
    body.tag = "head"
    tongue_ctrl = [
        Vector((0.0, head_c[1] - head_r[1] * 0.34, head_c[2] - head_r[2] * 0.88)),
        Vector((0.0, -0.315, 0.555)),
        Vector((0.0, -0.495, 0.480)),
        Vector((0.0, -0.635, 0.435)),
        Vector((0.0, -0.715, 0.465)),
        Vector((0.0, -0.720, 0.545)),
        Vector((0.0, -0.660, 0.600)),
    ]
    t_pts = core.catmull(tongue_ctrl, samples=4)
    n_t = len(t_pts)
    n_prof = 16
    t_rings = []
    side_v = Vector((1.0, 0.0, 0.0))
    for idx, pt in enumerate(t_pts):
        u_t = idx / max(1, n_t - 1)
        tan = (t_pts[min(idx + 1, n_t - 1)] - t_pts[max(idx - 1, 0)]).normalized()
        norm_v = side_v.cross(tan).normalized()
        w_t = 0.068 + 0.052 * math.sin(math.pi * min(1.0, u_t * 1.04)) - 0.040 * (u_t ** 2.2)
        h_t = 0.036 + 0.016 * math.sin(math.pi * u_t) - 0.018 * (u_t ** 2.2)
        ring = []
        for si in range(n_prof):
            phi = 2.0 * math.pi * si / n_prof
            cx_t = math.cos(phi) * w_t
            cy_t = math.sin(phi) * h_t
            if math.sin(phi) > 0.12:
                groove = 0.012 * (math.sin(phi) ** 1.6) * math.exp(-((math.cos(phi) * 2.8) ** 2)) * (1.0 - 0.40 * u_t)
                cy_t -= groove
            ring.append(pt + side_v * cx_t + norm_v * cy_t)
        t_rings.append(ring)
    vr_t = body.loft(
        t_rings,
        lambda k, i: "tongue_dk" if (k <= 2 or 10 <= i <= 14) else ("tongue_hi" if k >= len(t_rings) - 5 and i in (2, 3, 4, 5, 6) else "tongue"),
        closed=True,
        cap_start="tongue_dk",
    )
    body.fan(vr_t[-1], t_pts[-1] + (t_pts[-1] - t_pts[-2]).normalized() * 0.024, "tongue_hi", closed=True)

    # Lively plump arms reaching slightly forward & outward with 3 crisp ivory claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.312 * side, -0.02, 0.465))
        body.sphere(sh, 0.102, 0.098, 0.096, "main", segs=12, rings=6)
        body.tag = tag
        el = Vector((0.435 * side, -0.140, 0.440))
        wr = Vector((0.455 * side, -0.285, 0.468))
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.088, 0.084), (0.072, 0.068), (0.058, 0.056)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sculpted_claw_hand(
            wr,
            Vector((0.20 * side, -0.96, 0.08)).normalized(),
            Vector((0, 0, 1)),
            Vector((side, 0, 0)),
            0.058,
            "main",
            "claw_ivory",
            fingers=3,
        )

    # Sturdy chunky thighs + grounded wide 3-clawed lizard feet
    hip_x = 0.212
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((hip_x * 0.85 * side, 0.015, hip_z + 0.025), 0.122, 0.122, 0.114, "main", segs=12, rings=6)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z,
            0.098,
            0.074,
            "main",
            "main",
            pal_claw="claw_ivory",
            claw_count=3,
            foot_size=(0.148, 0.195, 0.068),
        )

    # Thick sculpted tapered rosy-pink iguana tail curving smoothly back & up with 2 pale cream rings
    body.tag = "tail"
    L.catmull_tube(
        body,
        [
            (0.0, 0.22, 0.22),
            (0.0, 0.46, 0.23),
            (0.0, 0.68, 0.33),
            (0.0, 0.785, 0.495),
            (0.0, 0.710, 0.640),
        ],
        [(0.195, 0.185), (0.165, 0.155), (0.118, 0.112), (0.072, 0.068), (0.030, 0.028)],
        segs=18,
        samples=4,
        pal_fn=lambda k, _i: "cream_band" if k in (5, 6, 11, 12) else "main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.22), (0.0, 0.76, 0.48)),
        ("Arm.L", "Body", (0.312, -0.02, 0.465), (0.455, -0.285, 0.468)),
        ("Arm.R", "Body", (-0.312, -0.02, 0.465), (-0.455, -0.285, 0.468)),
        ("Leg.L", "Root", (hip_x, 0.0, hip_z), (hip_x, -0.04, 0.02)),
        ("Leg.R", "Root", (-hip_x, 0.0, hip_z), (-hip_x, -0.04, 0.02)),
    ]
    w_body, w_tail = L._radial_seam_weight_fns(Vector((0.0, 0.34, 0.23)), half_w=0.40, b_a="Body", b_b="Tail")
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=(0.0, -0.18, 0.64),
        weight_overrides={"body": w_body, "tail": w_tail},
    )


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
