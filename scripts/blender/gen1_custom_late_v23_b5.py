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
    """Fierce museum-grade Gen-1 Electabuzz thunder-yeti:
    athletic V-tapered vibrant golden-yellow torso & muscular flexing arms/legs with
    crisp, flush, strictly L/R-symmetric jagged jet-black lightning-bolt stripes,
    deeply seated twin antennae flaring seamlessly into bulbous lightning-rod tip spheres,
    spiky electrified cheek tufts & head fur crest, sculpted dark lightning brow ridge,
    tiny white fangs cleanly below Joe's chin, 5-fingered clawed thunder-paws,
    3-clawed stomping yeti feet, and a sleek striped lightning whip-tail with tufted tip.
    """
    head_c = (0.0, -0.068, 0.885)
    head_r = (0.168, 0.154, 0.142)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "eb_gold": "#f4c225",
            "eb_bright": "#fde047",
            "eb_amber": "#d79e16",
            "eb_jet": "#181920",
            "eb_claw": "#f6f2e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="eb_gold",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=20,
        sculpt_rings=12,
    )
    hx, hy, hz = head_c

    def _closed_band_from_rings(r_in_bot, r_out_bot, r_out_top, r_in_top, pal: str, closed_u: bool = True, cap_ends: bool = False):
        """Build a watertight 4-ring cross-section closed manifold band (outward normals)."""
        n = len(r_in_bot)
        vr = [[body.vert(p) for p in ring] for ring in (r_in_bot, r_out_bot, r_out_top, r_in_top)]
        u_end = n if closed_u else (n - 1)
        for k in range(4):
            a, b = vr[k], vr[(k + 1) % 4]
            for i in range(u_end):
                j = (i + 1) % n
                body.face((a[i], a[j], b[j], b[i]), pal)
        if cap_ends and not closed_u:
            body.face((vr[0][0], vr[3][0], vr[2][0], vr[1][0]), pal)
            body.face((vr[0][-1], vr[1][-1], vr[2][-1], vr[3][-1]), pal)

    def _torso_bolt_open(sec, stations: list[tuple[float, float, float]], sub: int = 3, out: float = 0.006, sink: float = 0.005, reverse_theta: bool = False):
        """Flush, surface-hugging jagged lightning-bolt ribbon parameterized by (theta, z_bot, z_top) on Sec."""
        pts = []
        for idx in range(len(stations) - 1):
            th0, zb0, zt0 = stations[idx]
            th1, zb1, zt1 = stations[idx + 1]
            for s in range(sub):
                u = s / sub
                pts.append((th0 + (th1 - th0) * u, zb0 + (zb1 - zb0) * u, zt0 + (zt1 - zt0) * u))
        pts.append(stations[-1])
        if reverse_theta:
            pts = pts[::-1]
        r_ib, r_ob, r_ot, r_it = [], [], [], []
        for th, zb, zt in pts:
            r_ib.append(sec.pt(th, zb, grow=-sink))
            r_ob.append(sec.pt(th, zb, grow=out))
            r_ot.append(sec.pt(th, zt, grow=out))
            r_it.append(sec.pt(th, zt, grow=-sink))
        _closed_band_from_rings(r_ib, r_ob, r_ot, r_it, "eb_jet", closed_u=False, cap_ends=True)

    def _torso_bolt_360(sec, z_bot_fn, z_top_fn, n_u: int = 48, out: float = 0.006, sink: float = 0.005):
        """360-degree closed jagged lightning-bolt belt wrapping seamlessly around front, ribs, and back."""
        r_ib, r_ob, r_ot, r_it = [], [], [], []
        for i in range(n_u):
            # Start at -pi/2 so index symmetry mirrors cleanly around front (-pi/2) and back (+pi/2)
            th = -math.pi / 2.0 + 2.0 * math.pi * i / n_u
            zb = z_bot_fn(th)
            zt = z_top_fn(th)
            r_ib.append(sec.pt(th, zb, grow=-sink))
            r_ob.append(sec.pt(th, zb, grow=out))
            r_ot.append(sec.pt(th, zt, grow=out))
            r_it.append(sec.pt(th, zt, grow=-sink))
        _closed_band_from_rings(r_ib, r_ob, r_ot, r_it, "eb_jet", closed_u=True, cap_ends=False)

    def _limb_bolt_band(
        ctrl: list,
        radii: list,
        samples: int,
        t_center: float,
        half_w: float,
        zig_amp: float,
        n_teeth: int = 4,
        segs_u: int = 24,
        out: float = 0.005,
        sink: float = 0.005,
        mirror_x: bool = False,
        up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    ):
        """Flush closed-loop jagged lightning-bolt stripe hugging a catmull_tube limb with zero grid blocks."""
        pts = core.catmull([Vector(p) for p in ctrl], samples=samples)
        rv = core.catmull(
            [Vector((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else Vector((r, r, 0.0)) for r in radii],
            samples=samples,
        )
        m = len(pts)
        frames = []
        prev_u = None
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = Vector((0, 0, 1)) if tan.length < 1e-6 else tan.normalized()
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
            frames.append((p, u, v, rv[i].x, rv[i].y))

        def _sample_limb(t_val: float):
            t_c = max(0.0, min(1.0, t_val)) * (m - 1)
            k0 = min(m - 2, int(t_c))
            f = t_c - k0
            p0, u0, v0, rx0, ry0 = frames[k0]
            p1, u1, v1, rx1, ry1 = frames[k0 + 1]
            p = p0.lerp(p1, f)
            u = u0.lerp(u1, f).normalized()
            v = v0.lerp(v1, f).normalized()
            return p, u, v, rx0 + (rx1 - rx0) * f, ry0 + (ry1 - ry0) * f

        r_ib, r_ob, r_ot, r_it = [], [], [], []
        for i in range(segs_u):
            # Symmetric triangle-wave lightning teeth around the limb circumference
            phase = (i / segs_u) * n_teeth
            tri = 1.0 - 4.0 * abs((phase % 1.0) - 0.5)  # sharp -1..+1 zigzag
            dt = zig_amp * tri
            th = 2.0 * math.pi * i / segs_u
            ct, st = math.cos(th), math.sin(th)
            for t_edge, r_in_list, r_out_list in (
                (t_center - half_w + dt, r_ib, r_ob),
                (t_center + half_w + dt, r_it, r_ot),
            ):
                p, u, v, rx, ry = _sample_limb(t_edge)
                n_dir = (u * ct + v * st).normalized()
                surf = p + u * (rx * ct) + v * (ry * st)
                r_in_list.append(surf - n_dir * sink)
                r_out_list.append(surf + n_dir * out)

        if mirror_x:
            # Mirror across X=0 and reverse ring order so face winding remains strictly outward
            r_ib = [Vector((-p.x, p.y, p.z)) for p in r_ib[::-1]]
            r_ob = [Vector((-p.x, p.y, p.z)) for p in r_ob[::-1]]
            r_ot = [Vector((-p.x, p.y, p.z)) for p in r_ot[::-1]]
            r_it = [Vector((-p.x, p.y, p.z)) for p in r_it[::-1]]

        _closed_band_from_rings(r_ib, r_ob, r_ot, r_it, "eb_jet", closed_u=True, cap_ends=False)

    def _oni_claw_hand(wrist: Vector, fwd: Vector, up: Vector, side_v: Vector, rad: float):
        """Muscular 5-fingered clawed thunder-paw (4 fanned clawed fingers + opposable clawed thumb)."""
        palm_u = up.cross(fwd)
        if palm_u.length < 1e-5:
            palm_u = Vector((1.0, 0.0, 0.0)).cross(fwd)
        palm_u.normalize()
        palm_v = fwd.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(wrist, palm_u, palm_v, rad * 0.80, rad * 0.62, 10),
            core.axis_ring(wrist + fwd * (rad * 0.56), palm_u, palm_v, rad * 1.16, rad * 0.76, 10),
            core.axis_ring(wrist + fwd * (rad * 1.12), palm_u, palm_v, rad * 1.06, rad * 0.60, 10),
        ]
        body.loft(palm_rings, "eb_gold", closed=True, cap_start="eb_gold", cap_end="eb_gold")
        # 4 articulated muscular clawed fingers fanned across knuckle ridge
        for i in range(4):
            u_f = (i / 3.0 - 0.5) * 2.0
            kn = wrist + fwd * (rad * 1.06) + side_v * (u_f * rad * 0.78) + up * (rad * 0.10)
            mid = kn + fwd * (rad * 0.54) + side_v * (u_f * rad * 0.22) + up * (rad * 0.14)
            cb = mid + fwd * (rad * 0.36) - up * (rad * 0.12)
            ct = cb + fwd * (rad * 0.60) - up * (rad * 0.30)
            body.limb(
                [(kn, rad * 0.24), (mid, rad * 0.20), (cb, rad * 0.16)],
                "eb_gold",
                segs=7,
                cap_start="eb_gold",
                up_hint=up,
                smooth_path=False,
            )
            with L.mat_slot(body, "gloss"):
                body.cone(cb, ct, rad * 0.16, "eb_claw", segs=7, up_hint=up)
        # Opposable inner clawed thumb
        th_kn = wrist + fwd * (rad * 0.58) - side_v * (rad * 0.90) - up * (rad * 0.08)
        th_mid = th_kn + fwd * (rad * 0.42) - side_v * (rad * 0.36) - up * (rad * 0.12)
        th_cb = th_mid + fwd * (rad * 0.28) - side_v * (rad * 0.14) - up * (rad * 0.06)
        th_ct = th_cb + fwd * (rad * 0.46) + side_v * (rad * 0.14) - up * (rad * 0.16)
        body.limb(
            [(th_kn, rad * 0.25), (th_mid, rad * 0.21), (th_cb, rad * 0.17)],
            "eb_gold",
            segs=7,
            cap_start="eb_gold",
            up_hint=up,
            smooth_path=False,
        )
        with L.mat_slot(body, "gloss"):
            body.cone(th_cb, th_ct, rad * 0.17, "eb_claw", segs=7, up_hint=up)

    # Head: deeply seated twin black antennae flaring into solid bulbous lightning-rod tips,
    # spiky cheek tufts, spiky fur crest, sculpted dark lightning brow ridge, and tiny chin fangs!
    body.tag = "head"
    for side in (1, -1):
        # Deeply embedded antenna socket inside skull
        ant_root = Vector((0.056 * side, hy + 0.014, hz + head_r[2] * 0.42))
        body.sphere(ant_root, 0.046, 0.046, 0.044, "eb_jet", segs=12, rings=7)

        # Single continuous watertight stalk -> flared collar -> solidly seated bulbous tip sphere!
        ant_pts = core.catmull(
            [
                ant_root,
                Vector((0.098 * side, hy + 0.026, hz + head_r[2] * 0.85 + 0.075)),
                Vector((0.134 * side, hy + 0.042, hz + head_r[2] * 0.88 + 0.155)),
                Vector((0.148 * side, hy + 0.048, hz + head_r[2] * 0.90 + 0.205)),
                Vector((0.154 * side, hy + 0.050, hz + head_r[2] * 0.90 + 0.236)),
                Vector((0.158 * side, hy + 0.052, hz + head_r[2] * 0.90 + 0.268)),
            ],
            samples=2,
        )
        # Radii smoothly taper down the stalk, flare into a sturdy collar, and swell into the round bulb
        ant_ctrl_r = [
            Vector((0.032, 0.032, 0.0)),
            Vector((0.024, 0.024, 0.0)),
            Vector((0.022, 0.022, 0.0)),
            Vector((0.038, 0.038, 0.0)),  # flared tapered collar seating the bulb!
            Vector((0.058, 0.058, 0.0)),  # bulbous lightning-rod sphere equator
            Vector((0.038, 0.038, 0.0)),  # upper bulb dome
        ]
        ant_r = core.catmull(ant_ctrl_r, samples=2)
        ant_rings = []
        prev_u = None
        for idx, (p, r_vec) in enumerate(zip(ant_pts, ant_r)):
            tan = (ant_pts[min(idx + 1, len(ant_pts) - 1)] - ant_pts[max(idx - 1, 0)]).normalized()
            if prev_u is None:
                u, v = core.ortho_frame(tan, Vector((0, 1, 0)))
            else:
                u = (prev_u - tan * prev_u.dot(tan)).normalized()
                v = tan.cross(u).normalized()
            prev_u = u
            ant_rings.append(core.axis_ring(p, u, v, r_vec.x, r_vec.y, 14))
        with L.mat_slot(body, "gloss"):
            vr_ant = body.loft(ant_rings, "eb_jet", closed=True, cap_start="eb_jet")
            tip_tan = (ant_pts[-1] - ant_pts[-2]).normalized()
            body.fan(vr_ant[-1], ant_pts[-1] + tip_tan * 0.018, "eb_jet")
            # Solid overlapping collar-bulb reinforcement sphere for crisp faceted silhouette
            bulb_c = ant_pts[-2]
            body.sphere(bulb_c, 0.057, 0.057, 0.057, "eb_jet", segs=14, rings=9)

        # Layered spiky electrified golden cheek tufts (overlapping sculpted fur plumes rooted in skull)
        body.fur_plume(
            (0.095 * side, hy + 0.012, hz + 0.038),
            (0.180 * side, hy + 0.050, hz + 0.090),
            (0.262 * side, hy + 0.088, hz + 0.140),
            0.090,
            0.056,
            "eb_gold",
            "eb_bright",
            segs=6,
        )
        body.fur_plume(
            (0.102 * side, hy + 0.004, hz - 0.004),
            (0.205 * side, hy + 0.036, hz + 0.010),
            (0.292 * side, hy + 0.068, hz + 0.024),
            0.096,
            0.060,
            "eb_gold",
            "eb_bright",
            segs=6,
        )
        body.fur_plume(
            (0.100 * side, hy + 0.012, hz - 0.042),
            (0.186 * side, hy + 0.046, hz - 0.066),
            (0.258 * side, hy + 0.080, hz - 0.092),
            0.084,
            0.052,
            "eb_amber",
            "eb_gold",
            segs=6,
        )
        # Rear temple/jaw ruff tuft for rich 3/4 silhouette
        body.fur_plume(
            (0.085 * side, hy + 0.055, hz + 0.018),
            (0.165 * side, hy + 0.125, hz + 0.055),
            (0.220 * side, hy + 0.185, hz + 0.085),
            0.072,
            0.048,
            "eb_amber",
            "eb_gold",
            segs=6,
        )

        # Sculpted dark lightning brow ridge wrapping snugly above Joe's face (ZERO face clipping!)
        L.curved_blade(
            body,
            (0.0, hy - head_r[1] * 0.78, hz + head_r[2] * 0.60),
            (0.062 * side, hy - head_r[1] * 0.64, hz + head_r[2] * 0.80),
            (0.132 * side, hy - 0.025, hz + head_r[2] * 0.88),
            0.044,
            0.048,
            0.022,
            "eb_jet",
            "eb_jet",
            up_hint=Vector((0, -1, 0.45)),
        )
        # Secondary lightning brow wing flare hugging outer temple
        L.curved_blade(
            body,
            (0.086 * side, hy - head_r[1] * 0.46, hz + head_r[2] * 0.80),
            (0.130 * side, hy - 0.015, hz + head_r[2] * 0.88),
            (0.168 * side, hy + 0.042, hz + head_r[2] * 0.94),
            0.032,
            0.036,
            0.016,
            "eb_jet",
            "eb_jet",
            up_hint=Vector((0, -1, 0.5)),
        )

        # Tiny ivory-white fangs seated cleanly on lower golden jaw below Joe's chin (ZERO face clipping!)
        with L.mat_slot(body, "gloss"):
            body.cone(
                (0.036 * side, hy - head_r[1] * 0.70, hz - 0.092),
                (0.038 * side, hy - head_r[1] * 0.90, hz - 0.068),
                0.013,
                "eb_claw",
                segs=7,
                up_hint=Vector((0, -1, 0)),
            )

    # Spiky electrified golden head fur crest between and behind the antennae
    body.fur_plume(
        (0.0, hy + 0.018, hz + head_r[2] * 0.72),
        (0.0, hy + 0.068, hz + head_r[2] * 0.86 + 0.085),
        (0.0, hy + 0.125, hz + head_r[2] * 0.88 + 0.165),
        0.078,
        0.052,
        "eb_gold",
        "eb_bright",
        segs=6,
    )
    body.fur_plume(
        (0.0, hy + 0.058, hz + head_r[2] * 0.55),
        (0.0, hy + 0.122, hz + head_r[2] * 0.62 + 0.055),
        (0.0, hy + 0.185, hz + head_r[2] * 0.62 + 0.105),
        0.066,
        0.046,
        "eb_amber",
        "eb_gold",
        segs=6,
    )
    for side in (1, -1):
        body.fur_plume(
            (0.042 * side, hy + 0.042, hz + head_r[2] * 0.66),
            (0.076 * side, hy + 0.098, hz + head_r[2] * 0.74 + 0.065),
            (0.105 * side, hy + 0.148, hz + head_r[2] * 0.74 + 0.115),
            0.056,
            0.040,
            "eb_gold",
            "eb_bright",
            segs=6,
        )

    # Heroic athletic V-tapered muscular torso (28-seg, 13-ring faceted silhouette)
    body.tag = "body"
    hip_z, top_z = 0.28, 0.75
    segs = 28
    eb_sec = core.Sec(
        [
            (hip_z - 0.05, 0.028, 0.142, 0.138, 0.148),
            (hip_z + 0.01, 0.020, 0.198, 0.184, 0.196),
            (hip_z + 0.07, 0.014, 0.196, 0.178, 0.188),
            (hip_z + 0.13, 0.008, 0.188, 0.168, 0.176),
            (hip_z + 0.20, 0.000, 0.214, 0.190, 0.194),
            (hip_z + 0.27, -0.008, 0.260, 0.222, 0.214),
            (hip_z + 0.34, -0.016, 0.294, 0.244, 0.226),
            (hip_z + 0.40, -0.024, 0.286, 0.232, 0.216),
            (top_z - 0.05, -0.036, 0.226, 0.186, 0.182),
            (top_z - 0.02, -0.050, 0.168, 0.142, 0.144),
            (top_z, -0.058, 0.136, 0.122, 0.126),
            (top_z + 0.015, -0.062, 0.114, 0.106, 0.110),
        ],
        pf=0.90,
        pb=1.02,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], "eb_gold", closed=True, cap_start="eb_amber", cap_end="eb_gold")
    L.neck_bridge(body, (0.0, -0.058, top_z - 0.005), 0.126, 0.114, head_c, (1, 1, 1), "eb_gold", head_r=head_r)

    # Flush, crisp, strictly L/R-symmetric jagged jet-black lightning-bolt stripes on chest, abdomen, and back
    # 1. Iconic broad-shouldered front chest thunder-bolt chevron (sweeps diagonally from shoulders to bold sternum V-tip)
    cf = -math.pi / 2.0
    front_chest_bolt = [
        (cf - 1.30, 0.654, 0.696),
        (cf - 0.94, 0.606, 0.656),
        (cf - 0.76, 0.638, 0.684),
        (cf - 0.44, 0.544, 0.604),
        (cf - 0.26, 0.578, 0.630),
        (cf, 0.480, 0.556),
        (cf + 0.26, 0.578, 0.630),
        (cf + 0.44, 0.544, 0.604),
        (cf + 0.76, 0.638, 0.684),
        (cf + 0.94, 0.606, 0.656),
        (cf + 1.30, 0.654, 0.696),
    ]
    _torso_bolt_open(eb_sec, front_chest_bolt, sub=3, out=0.006, sink=0.005)

    # 2. Symmetric upper-back shoulder-blade lightning-bolt stripe (increasing theta -> outward!)
    cb = math.pi / 2.0
    back_chest_bolt = [
        (cb - 1.24, 0.644, 0.686),
        (cb - 0.90, 0.604, 0.650),
        (cb - 0.74, 0.632, 0.674),
        (cb - 0.42, 0.554, 0.606),
        (cb - 0.24, 0.580, 0.628),
        (cb, 0.506, 0.568),
        (cb + 0.24, 0.580, 0.628),
        (cb + 0.42, 0.554, 0.606),
        (cb + 0.74, 0.632, 0.674),
        (cb + 0.90, 0.604, 0.650),
        (cb + 1.24, 0.644, 0.686),
    ]
    _torso_bolt_open(eb_sec, back_chest_bolt, sub=3, out=0.006, sink=0.005)

    # 3. Sleek lateral oblique/rib lightning flashes framing the golden chest & abs cleanly
    for side in (1, -1):
        rib_stations = [
            (cf + side * 1.56, 0.528, 0.538),
            (cf + side * 1.28, 0.486, 0.530),
            (cf + side * 1.04, 0.512, 0.552),
            (cf + side * 0.76, 0.450, 0.494),
            (cf + side * 0.54, 0.464, 0.478),
        ]
        if side == 1:
            rib_stations = rib_stations[::-1]
        _torso_bolt_open(eb_sec, rib_stations, sub=3, out=0.006, sink=0.005)

    # 4. Sleek 360-degree continuous jagged lightning-bolt waist/abdomen belt (strictly symmetric L/R)
    def _waist_zig(th: float) -> float:
        # Distance from front (-pi/2) mirrored across X=0
        d = abs(((th + math.pi / 2.0 + math.pi) % (2.0 * math.pi)) - math.pi)
        # Sharp 6-peak symmetric lightning sawtooth wave around torso
        p = (d / math.pi) * 3.0
        tri = 1.0 - 4.0 * abs((p % 1.0) - 0.5)
        return 0.022 * tri

    _torso_bolt_360(
        eb_sec,
        lambda th: 0.340 + _waist_zig(th),
        lambda th: 0.388 + _waist_zig(th),
        n_u=48,
        out=0.006,
        sink=0.005,
    )

    # Muscular flexing arms with flush jagged lightning stripes, deltoid tufts & 5-fingered clawed paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.268 * side, -0.015, 0.642))
        body.sphere(sh + Vector((-0.012 * side, 0.0, 0.0)), 0.114, 0.104, 0.102, "eb_gold", segs=14, rings=8)

        body.tag = tag
        bi = Vector((0.374 * side, -0.032, 0.584))
        el = Vector((0.446 * side, -0.056, 0.520))
        fa = Vector((0.420 * side, -0.168, 0.526))
        wr = Vector((0.368 * side, -0.278, 0.545))
        arm_ctrl = [sh, bi, el, fa, wr]
        arm_r = [(0.102, 0.096), (0.096, 0.092), (0.078, 0.076), (0.090, 0.086), (0.068, 0.064)]

        body.sphere(sh, 0.104, 0.098, 0.096, "eb_gold", segs=12, rings=7)
        # Compact swept golden deltoid fur plumes hugging the muscular shoulder cap
        body.fur_plume(
            sh + Vector((0.01 * side, 0.0, 0.04)),
            sh + Vector((0.07 * side, 0.015, 0.082)),
            sh + Vector((0.135 * side, 0.030, 0.105)),
            0.086,
            0.056,
            "eb_gold",
            "eb_bright",
            segs=6,
        )
        body.fur_plume(
            sh + Vector((0.03 * side, 0.015, 0.015)),
            sh + Vector((0.10 * side, 0.035, 0.038)),
            sh + Vector((0.16 * side, 0.055, 0.052)),
            0.072,
            0.048,
            "eb_amber",
            "eb_gold",
            segs=6,
        )

        L.catmull_tube(
            body,
            arm_ctrl,
            arm_r,
            segs=16,
            samples=3,
            pal_fn="eb_gold",
            cap_start="eb_gold",
            cap_end="eb_gold",
        )
        body.sphere(el, 0.078, 0.076, 0.074, "eb_gold", segs=12, rings=7)

        # Flush jagged black lightning-bolt stripes on upper arm/shoulder & muscular forearm (strictly L/R-symmetric!)
        arm_ref_ctrl = [Vector((abs(p.x), p.y, p.z)) for p in arm_ctrl]
        _limb_bolt_band(arm_ref_ctrl, arm_r, 3, 0.24, 0.048, 0.026, n_teeth=4, segs_u=24, out=0.005, sink=0.005, mirror_x=(side == -1))
        _limb_bolt_band(arm_ref_ctrl, arm_r, 3, 0.72, 0.046, 0.026, n_teeth=4, segs_u=24, out=0.005, sink=0.005, mirror_x=(side == -1))

        # Muscular 5-fingered clawed thunder-paw
        hand_fwd = Vector((-0.18 * side, -0.94, 0.14)).normalized()
        _oni_claw_hand(wr, hand_fwd, Vector((0.0, 0.12, 0.99)).normalized(), Vector((float(side), -0.18, 0.0)).normalized(), 0.075)

    # Sturdy muscular striped legs & grounded 3-clawed stomping yeti feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx_ = 0.166 * side
        leg_ctrl = [
            (hx_ * 0.88, 0.00, hip_z + 0.01),
            (hx_ * 1.02, -0.022, 0.195),
            (hx_ * 1.04, -0.026, 0.125),
            (hx_ * 1.02, -0.032, 0.068),
        ]
        leg_r = [(0.106, 0.108), (0.098, 0.102), (0.084, 0.086), (0.072, 0.074)]
        body.sphere((hx_ * 0.88, 0.0, hip_z + 0.02), 0.110, 0.110, 0.102, "eb_gold", segs=14, rings=7)
        L.catmull_tube(
            body,
            leg_ctrl,
            leg_r,
            segs=16,
            samples=3,
            pal_fn="eb_gold",
            cap_start="eb_gold",
            cap_end="eb_gold",
        )
        # Flush jagged lightning-bolt stripes on muscular thigh & shin (strictly L/R-symmetric!)
        leg_ref_ctrl = [Vector((abs(p[0]), p[1], p[2])) for p in leg_ctrl]
        _limb_bolt_band(leg_ref_ctrl, leg_r, 3, 0.30, 0.060, 0.030, n_teeth=4, segs_u=24, out=0.005, sink=0.005, mirror_x=(side == -1), up_hint=Vector((0, -1, 0)))
        _limb_bolt_band(leg_ref_ctrl, leg_r, 3, 0.72, 0.058, 0.030, n_teeth=4, segs_u=24, out=0.005, sink=0.005, mirror_x=(side == -1), up_hint=Vector((0, -1, 0)))

        L.arched_paw(
            body,
            hx_ * 1.02,
            -0.062,
            0.0,
            0.158,
            0.205,
            0.066,
            "eb_gold",
            pal_claw="eb_claw",
            claw_count=3,
            claw_len=0.066,
            claw_r=0.018,
        )

    # Sleek long black-and-gold striped lightning whip-tail with tufted plume tip (Tail parented to Body)
    body.tag = "body"
    body.sphere((0.0, 0.165, 0.31), 0.084, 0.082, 0.078, "eb_gold", segs=12, rings=6)
    body.tag = "tail"
    tail_ctrl = [
        (0.0, 0.165, 0.31),
        (0.0, 0.420, 0.27),
        (0.0, 0.695, 0.43),
        (0.0, 0.805, 0.68),
        (0.0, 0.685, 0.91),
    ]
    tail_r = [(0.076, 0.074), (0.062, 0.060), (0.052, 0.050), (0.042, 0.040), (0.032, 0.032)]
    L.catmull_tube(
        body,
        tail_ctrl,
        tail_r,
        segs=14,
        samples=5,
        pal_fn="eb_gold",
        cap_start="eb_gold",
        cap_end="eb_jet",
    )
    # Crisp flush jagged lightning-bolt stripes evenly along the whip-tail
    for t_band in (0.16, 0.34, 0.52, 0.70, 0.87):
        _limb_bolt_band(tail_ctrl, tail_r, 5, t_band, 0.036, 0.016, n_teeth=3, segs_u=20, out=0.004, sink=0.004, up_hint=Vector((1, 0, 0)))

    # Sculpted bushy electrified fur-plume tail tip (seated smoothly without protruding bulb)
    tip_c = Vector((0.0, 0.685, 0.90))
    body.sphere(tip_c, 0.036, 0.036, 0.036, "eb_jet", segs=12, rings=7)
    for mid_off, end_off, w_p, t_p, p_main, p_tip in (
        (Vector((0.0, -0.045, 0.110)), Vector((0.0, -0.105, 0.220)), 0.092, 0.058, "eb_gold", "eb_bright"),
        (Vector((0.048, -0.020, 0.082)), Vector((0.095, -0.048, 0.162)), 0.072, 0.046, "eb_gold", "eb_bright"),
        (Vector((-0.048, -0.020, 0.082)), Vector((-0.095, -0.048, 0.162)), 0.072, 0.046, "eb_gold", "eb_bright"),
        (Vector((0.0, 0.050, 0.086)), Vector((0.0, 0.108, 0.172)), 0.072, 0.048, "eb_jet", "eb_amber"),
    ):
        body.fur_plume(tip_c, tip_c + mid_off, tip_c + end_off, w_p, t_p, p_main, p_tip, segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.058, top_z)),
        ("Head", "Body", (0.0, -0.058, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.165, 0.31), (0.0, 0.805, 0.68)),
        ("Arm.L", "Body", (0.268, -0.015, 0.642), (0.372, -0.315, 0.502)),
        ("Arm.R", "Body", (-0.268, -0.015, 0.642), (-0.372, -0.315, 0.502)),
        ("Leg.L", "Root", (0.166, 0.0, hip_z), (0.17, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.166, 0.0, hip_z), (-0.17, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_v23(spec: dict):
    """Gen-1 Lickitung (#108): plump rosy-pink kaiju-lizard torso with strictly L/R-symmetric
    curved cream-yellow belly chevron bands & thigh chevrons, smooth stout neck/cheeks,
    sculpted lower mouth cleanly beneath Joe's face, HUGE dramatic curling/looping glistening
    thick pink tongue thrusting boldly forward/outward, expressive 3-clawed hands, grounded
    3-clawed feet, and a massive thick tapering pink dinosaur tail sweeping visibly out in 3/4 view.
    """
    head_c = (0.0, -0.065, 0.768)
    head_r = (0.222, 0.208, 0.174)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tongue_dk": "#bd3460",
            "tongue_mid": "#f26b96",
            "tongue_hi": "#ff98bc",
            "mouth_maw": "#5c142e",
            "cream_band": "#f9e8b6",
            "cream_hi": "#fdf5de",
            "pink_dk": "#cf6887",
            "pink_hi": "#f9b4c9",
            "claw_ivory": "#f6f2e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.72, 0.66),
        sculpt_segs=18,
        sculpt_rings=10,
        sculpt_mat="body",
    )

    def _flush_torso_crescent(
        sec: core.Sec,
        z_mid: float,
        arch_dz: float,
        half_w_rad: float,
        band_h: float,
        pal_name: str,
        n_u: int = 21,
        protrude: float = 0.005,
        sink: float = 0.008,
    ):
        """Build a watertight, strictly L/R-symmetric flush curved crescent band on the front torso."""
        rings = []
        for iu in range(n_u):
            s = -1.0 + 2.0 * iu / (n_u - 1)
            th = -math.pi * 0.5 + s * half_w_rad
            zc = z_mid + arch_dz * (s * s - 0.35)
            taper = math.sqrt(max(0.08, 1.0 - 0.86 * (s * s)))
            hh = 0.5 * band_h * taper
            p_bot = sec.pt(th, zc - hh)
            p_top = sec.pt(th, zc + hh)
            n_bot = sec.normal(th, zc - hh)
            n_top = sec.normal(th, zc + hh)
            rings.append([
                p_bot - n_bot * sink,
                p_bot + n_bot * protrude,
                p_top + n_top * protrude,
                p_top - n_top * sink,
            ])
        body.loft(rings, pal_name, closed=True, cap_start=pal_name, cap_end=pal_name)

    def _flush_thigh_chevron(sec: core.Sec, side: int):
        """Build a watertight, strictly L/R-symmetric flush pale-cream V-chevron on the outer-front thigh."""
        n_u = 11
        rings = []
        th_c = -math.pi * 0.5 + side * math.radians(52.0)
        for iu in range(n_u):
            u = -1.0 + 2.0 * iu / (n_u - 1)
            th = th_c + u * math.radians(17.0)
            u_loc = u * side
            zc = 0.210 + 0.032 * abs(u_loc)
            taper = math.sqrt(max(0.18, 1.0 - 0.78 * (u * u)))
            hh = 0.022 * taper
            p_bot = sec.pt(th, zc - hh)
            p_top = sec.pt(th, zc + hh)
            n_bot = sec.normal(th, zc - hh)
            n_top = sec.normal(th, zc + hh)
            rings.append([
                p_bot - n_bot * 0.008,
                p_bot + n_bot * 0.005,
                p_top + n_top * 0.005,
                p_top - n_top * 0.008,
            ])
        body.loft(rings, "cream_band", closed=True, cap_start="cream_band", cap_end="cream_band")

    # Plump, stout rosy-pink kaiju-lizard torso flowing smoothly into neck/shoulders
    body.tag = "body"
    hip_z, top_z = 0.17, 0.655
    segs = 30
    lk_sec = core.Sec(
        [
            (0.115, 0.036, 0.220, 0.200, 0.215),
            (0.145, 0.028, 0.305, 0.282, 0.296),
            (0.185, 0.018, 0.362, 0.338, 0.350),
            (0.230, 0.008, 0.388, 0.364, 0.374),
            (0.280, 0.000, 0.394, 0.372, 0.380),
            (0.335, -0.006, 0.386, 0.364, 0.372),
            (0.390, -0.012, 0.366, 0.344, 0.352),
            (0.445, -0.020, 0.338, 0.316, 0.324),
            (0.495, -0.028, 0.302, 0.282, 0.290),
            (0.545, -0.038, 0.266, 0.246, 0.256),
            (0.590, -0.048, 0.232, 0.214, 0.222),
            (0.625, -0.056, 0.208, 0.194, 0.200),
            (top_z, -0.062, 0.194, 0.182, 0.188),
        ],
        pf=0.95,
        pb=1.0,
    )
    lk_rings = [lk_sec.ring(z, segs) for z in lk_sec.z]
    vr_torso = body.loft(
        lk_rings,
        lambda k, _i: "pink_dk" if k == 0 else "main",
        closed=True,
        cap_end="main",
    )
    body.fan(vr_torso[0], Vector((0.0, 0.038, 0.100)), "pink_dk", closed=True, flip=True)

    # Strictly L/R-symmetric curved cream-yellow belly chevron bands & thigh chevrons
    _flush_torso_crescent(lk_sec, z_mid=0.455, arch_dz=0.072, half_w_rad=math.radians(52.0), band_h=0.046, pal_name="cream_band")
    _flush_torso_crescent(lk_sec, z_mid=0.308, arch_dz=0.080, half_w_rad=math.radians(56.0), band_h=0.048, pal_name="cream_band")
    for side in (1, -1):
        _flush_thigh_chevron(lk_sec, side)

    # Smooth stout neck & chubby cheeks framing Joe's head with zero pinch
    L.neck_bridge(body, (0.0, -0.058, top_z - 0.045), 0.192, 0.182, head_c, (1, 1, 1), "main", segs=20, head_r=head_r)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.088 * side, -0.112, 0.688), 0.080, 0.074, 0.066, "main", segs=12, rings=6)

    # Sculpted lower mouth collar + dark inner cavity cleanly beneath Joe's face (zero side-view gap or clipping!)
    mouth_c = Vector((0.0, -0.210, 0.602))
    mouth_ax = Vector((0.0, -0.95, -0.31)).normalized()
    mu, mv = core.ortho_frame(mouth_ax, Vector((0.0, 0.0, 1.0)))
    mouth_prof = [
        (-0.070, 0.120, 0.058, "main"),
        (-0.020, 0.132, 0.062, "main"),
        (0.012, 0.138, 0.064, "pink_dk"),
        (0.032, 0.126, 0.058, "pink_hi"),
        (0.028, 0.104, 0.044, "mouth_maw"),
        (-0.028, 0.088, 0.038, "mouth_maw"),
    ]
    m_rings = [core.axis_ring(mouth_c + mouth_ax * ax_off, mu, mv, rx_m, ry_m, 18) for ax_off, rx_m, ry_m, _ in mouth_prof]
    with L.mat_slot(body, "matte"):
        body.loft(m_rings, lambda k, _i: mouth_prof[k][3], closed=True, cap_start="main", cap_end="mouth_maw")

    # HUGE dramatic curling, looping, glistening thick pink tongue thrusting boldly forward/outward!
    tongue_ctrl = [
        Vector((0.0, -0.140, 0.606)),
        Vector((0.0, -0.280, 0.576)),
        Vector((0.0, -0.440, 0.488)),
        Vector((0.0, -0.575, 0.410)),
        Vector((0.0, -0.652, 0.428)),
        Vector((0.0, -0.648, 0.502)),
        Vector((0.0, -0.588, 0.542)),
    ]
    t_pts = core.catmull(tongue_ctrl, samples=4)
    n_t = len(t_pts)
    n_prof = 18
    t_rings = []
    side_v = Vector((1.0, 0.0, 0.0))
    for idx, pt in enumerate(t_pts):
        u_t = idx / max(1, n_t - 1)
        tan = (t_pts[min(idx + 1, n_t - 1)] - t_pts[max(idx - 1, 0)]).normalized()
        norm_v = tan.cross(side_v).normalized()
        w_t = 0.088 + 0.056 * math.sin(math.pi * min(1.0, u_t * 1.02)) - 0.014 * (u_t ** 2.6)
        h_t = 0.044 + 0.024 * math.sin(math.pi * u_t) - 0.010 * (u_t ** 2.4)
        ring = []
        for si in range(n_prof):
            phi = 2.0 * math.pi * si / n_prof
            c_p, s_p = math.cos(phi), math.sin(phi)
            cx_t = core.sgn(c_p) * (abs(c_p) ** 0.86) * w_t
            cy_t = core.sgn(s_p) * (abs(s_p) ** 0.90) * h_t
            if s_p > 0.14 and u_t < 0.88:
                groove = 0.015 * (s_p ** 1.4) * math.exp(-((c_p * 3.0) ** 2)) * (1.0 - 0.40 * u_t)
                cy_t -= groove
            ring.append(pt + side_v * cx_t + norm_v * cy_t)
        t_rings.append(ring)

    def _tongue_pal(k: int, i: int) -> str:
        if k <= 2:
            return "tongue_dk"
        if i in (4, 5) and 3 <= k < len(t_rings) - 5:
            return "tongue_dk"
        if k >= len(t_rings) - 5 and i in (2, 3, 4, 5, 6, 7):
            return "tongue_hi"
        if 1 <= i <= 8:
            return "tongue_mid" if k < len(t_rings) - 8 else "tongue_hi"
        return "tongue"

    with L.mat_slot(body, "gloss"):
        vr_t = body.loft(t_rings, _tongue_pal, closed=True, cap_start="tongue_dk")
        body.fan(vr_t[-1], t_pts[-1] + (t_pts[-1] - t_pts[-2]).normalized() * 0.020, "tongue_hi", closed=True)

    # Expressive plump 3-clawed kaiju arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.292 * side, -0.042, 0.470))
        body.sphere(sh, 0.104, 0.102, 0.098, "main", segs=12, rings=6)
        body.tag = tag
        el = Vector((0.405 * side, -0.142, 0.460))
        wr = Vector((0.442 * side, -0.245, 0.532))
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.094, 0.090), (0.080, 0.076), (0.068, 0.064)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sculpted_claw_hand(
            wr,
            Vector((0.26 * side, -0.84, 0.48)).normalized(),
            Vector((0.0, 0.45, 0.90)).normalized(),
            Vector((side, 0.0, 0.0)),
            0.066,
            "main",
            "claw_ivory",
            fingers=3,
        )

    # Sturdy chunky thighs + grounded wide 3-clawed lizard feet
    hip_x = 0.228
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        thigh_c = Vector((hip_x * 0.95 * side, -0.042, hip_z + 0.030))
        body.sphere(thigh_c, 0.132, 0.138, 0.124, "main", segs=14, rings=8)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z,
            0.108,
            0.082,
            "main",
            "main",
            pal_claw="claw_ivory",
            claw_count=3,
            foot_size=(0.164, 0.220, 0.074),
        )

    # Massive thick tapering pink dinosaur tail sweeping visibly out in 3/4 view (parented to Body)
    body.tag = "tail"
    L.catmull_tube(
        body,
        [
            (0.0, 0.18, 0.25),
            (0.08, 0.44, 0.22),
            (0.18, 0.67, 0.29),
            (0.25, 0.78, 0.45),
            (0.24, 0.72, 0.62),
        ],
        [(0.205, 0.188), (0.174, 0.162), (0.128, 0.120), (0.080, 0.075), (0.036, 0.034)],
        segs=20,
        samples=5,
        pal_fn=lambda k, _i: "cream_band" if k in (6, 7, 13, 14) else "main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.25), (0.22, 0.72, 0.44)),
        ("Arm.L", "Body", (0.292, -0.042, 0.470), (0.442, -0.245, 0.532)),
        ("Arm.R", "Body", (-0.292, -0.042, 0.470), (-0.442, -0.245, 0.532)),
        ("Leg.L", "Root", (hip_x, 0.0, hip_z), (hip_x, -0.04, 0.02)),
        ("Leg.R", "Root", (-hip_x, 0.0, hip_z), (-hip_x, -0.04, 0.02)),
    ]
    w_body, w_tail = L._radial_seam_weight_fns(Vector((0.02, 0.28, 0.24)), half_w=0.38, b_a="Body", b_b="Tail")
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=(0.0, -0.20, 0.66),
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
