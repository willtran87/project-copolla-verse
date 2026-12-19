"""Copollamon v23 high-detail low-poly overhaul for all 20 Gen-1 Batch 6 species (#127-#151).

Species:
  pinsirjoe, taurosjoe, gyaradosjoe, eeveejoe, vaporeonjoe, jolteonjoe, flareonjoe,
  porygonjoe, omanytejoe, omastarjoe, kabutojoe, kabutopsjoe, aerodactyljoe,
  snorlaxjoe, articunojoe, zapdosjoe, moltresjoe, dratinijoe, dragonairjoe, mewjoe.

Dispatched from `scripts/blender/build_gen1_batch6.py` via `V23_B6_BUILDERS`.
Reuses shared rig, face, and export helpers from `blender.gen1_custom_late`, `blender.core`,
and `blender.joe_face` without modifying those shared modules.
"""

from __future__ import annotations

import math

from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


def _ellipse_ring(center, rx: float, rz: float, n: int = 12, y_off: float = 0.0) -> list[Vector]:
    cx, cy, cz = center
    return [
        Vector((cx + rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / n), cy + y_off, cz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / n)))
        for i in range(n)
    ]


def _hz_ring(cy: float, z: float, rx: float, ry_f: float, ry_b: float, n: int = 12) -> list[Vector]:
    pts = []
    for i in range(n):
        ang = -math.pi / 2 + 2.0 * math.pi * i / n
        ca, sa = math.cos(ang), math.sin(ang)
        ry = ry_f if sa < 0 else ry_b
        pts.append(Vector((rx * ca, cy + ry * sa, z)))
    return pts


def _mirror_vec(v: Vector, side: int) -> Vector:
    return Vector((v.x * side, v.y, v.z))


def _poly_prism(part: core.Part, center, pts_xy, z0: float, z1: float, pal_side: str, pal_top: str | None = None, pal_bot: str | None = None):
    """Build a crisp flat-sided polygon prism centered at (center.x, center.y)."""
    cx, cy, cz = center
    r0 = [Vector((cx + x, cy + y, cz + z0)) for x, y in pts_xy]
    r1 = [Vector((cx + x, cy + y, cz + z1)) for x, y in pts_xy]
    part.loft([r0, r1], pal_side, closed=True, cap_start=pal_bot or pal_side, cap_end=pal_top or pal_side)


def _feathered_wing(
    part: core.Part,
    shoulder: Vector,
    elbow: Vector,
    wrist: Vector,
    tip: Vector,
    side: int,
    pal_top: str,
    pal_bot: str,
    pal_accent: str | None = None,
    n_primaries: int = 5,
    spread: float = 0.24,
    feather_len: float = 0.26,
    thick: float = 0.022,
):
    """Dynamic soaring bird wing with leading arm tube and layered swept feathers."""
    s, e, w, t = _mirror_vec(shoulder, side), _mirror_vec(elbow, side), _mirror_vec(wrist, side), _mirror_vec(tip, side)
    L.catmull_tube(
        part,
        [s, e, w, t],
        [(0.056, 0.050), (0.048, 0.042), (0.036, 0.030), (0.014, 0.012)],
        segs=7,
        samples=2,
        pal_fn=pal_top,
        cap_start=pal_top,
        cap_end=pal_top,
    )
    # Layered inner covert feathers
    for k in range(3):
        u = (k + 0.35) / 3.2
        b = s.lerp(w, u)
        fb_len = feather_len * (0.72 + 0.14 * k)
        m = b + Vector((0.03 * side, 0.12, -0.05 * fb_len))
        tp = b + Vector((0.05 * side, 0.24 + 0.04 * k, -0.18 * fb_len))
        L.curved_blade(part, b, m, tp, 0.12, 0.10, thick * 1.15, pal_accent or pal_top, pal_bot, up_hint=Vector((0, 0, 1)))
    # Primary flight feathers sweeping outward and back
    for i in range(n_primaries):
        u = i / max(1, n_primaries - 1)
        b = e.lerp(t, 0.12 + 0.80 * u)
        ln = feather_len * (0.86 + 0.34 * math.sin(u * math.pi * 0.85))
        dir_v = Vector(((0.42 + 0.56 * u) * side, 0.62 - 0.16 * u, 0.10 + 0.28 * u)).normalized()
        m = b + dir_v * (ln * 0.52) + Vector((0, 0, 0.02))
        tp = b + dir_v * ln + Vector((0, 0.04, -0.03 * (1.0 - u)))
        col_top = pal_accent if (pal_accent and i == n_primaries - 1) else pal_top
        L.curved_blade(part, b, m, tp, spread * 0.34, spread * 0.28, thick, col_top, pal_bot, up_hint=Vector((0, 0, 1)))


def _eevee_quad_body(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    torso_z: float,
    y_chest: float,
    y_rump: float,
    rx_chest: float,
    rz_chest: float,
    rx_mid: float,
    rz_mid: float,
    rx_rump: float,
    rz_rump: float,
    pal_main: str,
    pal_neck: str,
    pal_foot: str,
    leg_r_top: float = 0.060,
    leg_r_bot: float = 0.034,
):
    """Broad natural quadruped torso shared across Eeveelutions (no narrow front plank)."""
    body.tag = "body"
    spine = [
        (y_chest - 0.08, torso_z + 0.02, rx_chest * 0.84, rz_chest * 0.82),
        (y_chest + 0.04, torso_z + 0.04, rx_chest, rz_chest),
        ((y_chest + y_rump) * 0.5, torso_z + 0.01, rx_mid, rz_mid),
        (y_rump - 0.02, torso_z + 0.02, rx_rump, rz_rump),
        (y_rump + 0.11, torso_z + 0.01, rx_rump * 0.56, rz_rump * 0.52),
    ]
    rings = [_ellipse_ring((0.0, sy, sz), rx, rz, n=12) for sy, sz, rx, rz in spine]
    with L.mat_slot(body, "matte"):
        body.loft(rings, pal_main, cap_start=pal_main, cap_end=pal_main)
        L.neck_bridge(body, (0.0, y_chest - 0.01, torso_z + 0.09), rx_chest * 0.56, rx_chest * 0.54, head_c, (1, 1, 1), pal_neck, head_r=head_r)
        # Integrated hip & shoulder hubs so legs emerge cleanly
        for sx, sy in ((rx_chest * 0.68, y_chest + 0.04), (-rx_chest * 0.68, y_chest + 0.04), (rx_rump * 0.66, y_rump - 0.02), (-rx_rump * 0.66, y_rump - 0.02)):
            body.sphere((sx, sy, torso_z - 0.02), leg_r_top * 1.18, leg_r_top * 1.18, leg_r_top * 1.15, pal_main, segs=8, rings=5)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, rx_chest * 0.66, y_chest + 0.04),
        ("arm_r", True, -1, rx_chest * 0.66, y_chest + 0.04),
        ("leg_l", False, 1, rx_rump * 0.64, y_rump - 0.02),
        ("leg_r", False, -1, rx_rump * 0.64, y_rump - 0.02),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, leg_r_top, leg_r_bot, pal_main, pal_foot, claw_count=3)


def _coil_serpent_loft(
    body: core.Part,
    pts: list[Vector],
    rads: list[tuple[float, float]],
    pal_back: str,
    pal_belly: str,
    segs: int = 12,
    samples: int = 3,
    tag_fn=None,
):
    """Smooth S-coiled serpent tube with clean front-facing segmented belly color."""
    def _pal(k, i, c_mid, p_mid):
        # Belly faces forward (-Y) on upright neck and slightly down-forward on coils
        d = (p_mid - c_mid)
        if d.length > 1e-5:
            dn = d.normalized()
            if dn.y < -0.35 or (c_mid.z < 0.25 and dn.z < -0.30):
                return pal_belly
        return pal_back

    return L.catmull_tube(
        body,
        pts,
        rads,
        segs=segs,
        samples=samples,
        tag_fn=tag_fn,
        pal_pos_fn=_pal,
        cap_start=pal_back,
        cap_end=pal_back,
        up_hint=Vector((0, 0, 1)),
    )


def _ammonite_shell(
    body: core.Part,
    center: Vector,
    outer_r: float,
    width: float,
    pal_main: str,
    pal_stripe: str,
    pal_rim: str,
    spikes: bool = False,
    pal_spike: str = "horn",
):
    """Large ribbed spiral ammonite shell coiled behind the head with clean concentric segments."""
    body.tag = "body"
    n_arc = 22
    pts, rads = [], []
    # Spiral coiled in the YZ plane behind center, starting small near core and opening outward-forward
    for i in range(n_arc + 1):
        t = i / n_arc
        ang = -0.55 * math.pi + t * 2.55 * math.pi
        rr = outer_r * (0.20 + 0.80 * (t ** 1.15))
        y = center.y + math.cos(ang) * rr * 0.92
        z = center.z + math.sin(ang) * rr
        x = 0.0
        pts.append(Vector((x, y, z)))
        tube_w = width * (0.26 + 0.74 * t)
        tube_h = outer_r * (0.14 + 0.27 * t)
        rads.append((tube_w, tube_h))

    def _pal(k, i, c_mid, p_mid):
        return pal_stripe if (k % 3 == 0) else pal_main

    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            pts,
            rads,
            segs=10,
            samples=1,
            pal_pos_fn=_pal,
            cap_start=pal_rim,
            cap_end=pal_rim,
            up_hint=Vector((1, 0, 0)),
        )
        # Solid inner core hubs closing the spiral sides neatly (zero see-through gaps)
        for sd in (1, -1):
            body.sphere((width * 0.30 * sd, center.y, center.z), width * 0.24, outer_r * 0.48, outer_r * 0.48, pal_stripe, segs=10, rings=6)

    if spikes:
        # Sharp curved bone spikes projecting radially off the outer spiral ridge
        with L.mat_slot(body, "horn"):
            for i in (7, 10, 13, 16):
                p = pts[i]
                out = (p - center)
                if out.length < 1e-4:
                    continue
                out.normalize()
                base = p - out * (outer_r * 0.06)
                tip = p + out * (outer_r * 0.44) + Vector((0, 0.03, 0.04))
                for sd in (-0.075, 0.075) if i in (10, 13, 16) else (0.0,):
                    body.cone(base + Vector((sd, 0, 0)), tip + Vector((sd * 1.4, 0, 0)), 0.052, pal_spike, segs=6)


# --------------------------------------------------------------------------------------
# 1. pinsirjoe (#127)
# --------------------------------------------------------------------------------------
def build_pinsir_v23(spec: dict):
    head_c = (0.0, -0.11, 0.54)
    head_r = (0.215, 0.195, 0.195)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"tooth": "#f5f1e6", "armor": "#7c5e4a", "inner": "#3b2c23"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
    )

    # Massive tall inward-curving white stag pincers with sharp triangular inner teeth
    body.tag = "head"
    with L.mat_slot(body, "horn"):
        for side in (1, -1):
            p_ctrl = [
                Vector((0.125 * side, head_c[1] + 0.02, head_c[2] + 0.14)),
                Vector((0.265 * side, head_c[1] + 0.03, head_c[2] + 0.30)),
                Vector((0.305 * side, head_c[1] + 0.01, head_c[2] + 0.52)),
                Vector((0.210 * side, head_c[1] - 0.04, head_c[2] + 0.72)),
                Vector((0.085 * side, head_c[1] - 0.06, head_c[2] + 0.80)),
            ]
            pts, _ = L.catmull_tube(
                body,
                p_ctrl,
                [(0.082, 0.070), (0.072, 0.060), (0.056, 0.046), (0.038, 0.032), (0.012, 0.010)],
                segs=8,
                samples=2,
                pal_fn="tooth",
                cap_start="dark",
                cap_end="tooth",
            )
            # Inner serrated pincer teeth pointing toward centerline
            for idx, ln, r in ((2, 0.095, 0.032), (4, 0.115, 0.036), (6, 0.105, 0.032), (8, 0.072, 0.024)):
                if idx < len(pts):
                    bp = pts[idx]
                    tp = bp + Vector((-ln * side, -0.02, 0.03))
                    body.cone(bp, tp, r, "tooth", segs=5)
            # Base collar ring seating pincer into beetle skull
            body.sphere((0.13 * side, head_c[1] + 0.02, head_c[2] + 0.15), 0.088, 0.078, 0.072, "dark", segs=8, rings=5)

    # Stocky armored oval beetle carapace with dark vertical mouth-slit belly panel
    body.tag = "body"
    sec = core.Sec(
        [
            (0.16, 0.03, 0.16, 0.15, 0.16),
            (0.28, 0.02, 0.25, 0.22, 0.24),
            (0.44, 0.03, 0.27, 0.21, 0.25),
            (0.58, 0.02, 0.23, 0.18, 0.22),
            (0.68, 0.01, 0.17, 0.14, 0.17),
        ],
        pf=0.92,
        pb=1.02,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 14) for z in sec.z], "main", cap_start="dark", cap_end="main")
        # Ribbed armor bands around midsection (kept below face)
        for rz in (0.30, 0.38):
            body.rounded_belt_or_collar((0.0, 0.02, rz), 0.258, 0.220, 0.028, "armor", "dark", segs=12)
        # Signature dark vertical beetle grille on lower belly (below Joe's face)
        body.box((0.0, -0.215, 0.29), 0.115, 0.032, 0.165, "inner")
        for tz in (0.240, 0.278, 0.316, 0.354):
            body.box((0.0, -0.229, tz), 0.098, 0.018, 0.018, "tooth")

    # Muscular jointed beetle arms angled out and upward with 3-claw fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.23 * side, -0.01, 0.44))
        el = Vector((0.39 * side, -0.06, 0.46))
        wr = Vector((0.46 * side, -0.14, 0.62))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, el, wr], [(0.062, 0.058), (0.050, 0.048), (0.056, 0.052)], segs=8, samples=2, pal_fn="main", cap_start="dark", cap_end="dark")
            body.sphere(el, 0.062, 0.058, 0.058, "dark", segs=8, rings=5)
            body.sculpted_claw_hand(wr, Vector((0.18 * side, -0.5, 0.85)).normalized(), Vector((0, -1, 0)), Vector((side, 0, 0)), 0.068, "main", "tooth", fingers=3)

    # Sturdy splayed beetle legs with dual claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hp = Vector((0.17 * side, 0.02, 0.24))
        kn = Vector((0.25 * side, -0.02, 0.12))
        ft = Vector((0.24 * side, -0.09, 0.032))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [hp, kn, ft], [(0.072, 0.068), (0.060, 0.056), (0.056, 0.052)], segs=8, samples=2, pal_fn="main", cap_start="dark", cap_end="dark")
            body.cone(ft + Vector((0.02 * side, -0.02, 0.01)), ft + Vector((0.05 * side, -0.10, -0.02)), 0.028, "tooth", segs=5)
            body.cone(ft + Vector((-0.02 * side, -0.02, 0.01)), ft + Vector((-0.03 * side, -0.10, -0.02)), 0.028, "tooth", segs=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, -0.02, 0.48)),
        ("Head", "Body", (0.0, -0.02, 0.48), (0.0, head_c[1], head_c[2] + head_r[2] + 0.12)),
        ("Tail", "Body", (0.0, 0.18, 0.28), (0.0, 0.30, 0.26)),
        ("Arm.L", "Body", (0.23, -0.01, 0.44), (0.46, -0.14, 0.62)),
        ("Arm.R", "Body", (-0.23, -0.01, 0.44), (-0.46, -0.14, 0.62)),
        ("Leg.L", "Root", (0.17, 0.02, 0.24), (0.24, -0.09, 0.03)),
        ("Leg.R", "Root", (-0.17, 0.02, 0.24), (-0.24, -0.09, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. taurosjoe (#128)
# --------------------------------------------------------------------------------------
def build_tauros_v23(spec: dict):
    head_c = (0.0, -0.46, 0.48)
    head_r = (0.165, 0.150, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"mane": "#4f3624", "stud": "#c8d0dc", "tuft": "#546074"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "metal"):
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.115 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.62),
                    (0.320 * side, head_c[1] - 0.06, head_c[2] + head_r[2] * 0.68 + 0.09),
                    (0.355 * side, head_c[1] - 0.25, head_c[2] + head_r[2] * 0.68 + 0.28),
                    (0.245 * side, head_c[1] - 0.30, head_c[2] + head_r[2] * 0.68 + 0.39),
                ],
                [(0.062, 0.062), (0.045, 0.045), (0.025, 0.025), (0.009, 0.009)],
                segs=8,
                samples=2,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
            body.sphere((0.142 * side, head_c[1], head_c[2] + head_r[2] * 0.64), 0.064, 0.052, 0.062, "stud", segs=8, rings=5)
        # 3 silver forehead studs in classic triangular vertical line
        for s_z, s_y, s_r in ((0.64, -0.92, 0.027), (0.86, -0.76, 0.023), (1.02, -0.52, 0.019)):
            body.sphere((0.0, head_c[1] + head_r[1] * s_y, head_c[2] + head_r[2] * s_z), s_r, s_r * 0.72, s_r, "stud", segs=8, rings=5)

    with L.mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.72), 0.072, 0.058, 0.038, "main", segs=10, rings=5)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.96, head_c[2] - head_r[2] * 0.75), 0.048, 0.028, 0.026, "dark", segs=8, rings=4)

    body.tag = "body"
    torso_z = 0.37
    y_chest, y_mid, y_rump = -0.28, 0.05, 0.38
    spine = [
        (y_chest - 0.10, torso_z + 0.04, 0.25, 0.22),
        (y_chest + 0.02, torso_z + 0.08, 0.38, 0.31),
        (y_mid, torso_z + 0.02, 0.25, 0.225),
        (y_rump - 0.04, torso_z + 0.02, 0.27, 0.24),
        (y_rump + 0.11, torso_z + 0.01, 0.15, 0.13),
    ]
    rings = [_ellipse_ring((0.0, sy, sz), rx, rz, n=12) for sy, sz, rx, rz in spine]
    with L.mat_slot(body, "matte"):
        body.loft(rings, "main", cap_start="main", cap_end="main")
        L.neck_bridge(body, (0.0, y_chest, torso_z + 0.11), 0.22, 0.20, head_c, (1, 1, 1), "mane", head_r=head_r)
        # Extra shaggy dark mane enveloping forequarters
        body.sphere((0.0, y_chest + 0.02, torso_z + 0.09), 0.39, 0.30, 0.31, "mane", segs=12, rings=7)
        body.sphere((0.0, y_chest - 0.10, torso_z + 0.04), 0.32, 0.23, 0.26, "mane", segs=12, rings=6)
        for i in range(18):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 18
            p0 = Vector((math.cos(ang) * 0.26, y_chest + 0.02 + math.sin(ang) * 0.19, torso_z + 0.11))
            p1 = Vector((math.cos(ang) * 0.43, y_chest - 0.02 + math.sin(ang) * 0.26, torso_z - 0.16))
            body.cone(p0, p1, 0.084, "mane", segs=6)
        body.fur_plume((0.0, y_chest - 0.20, torso_z - 0.02), (0.0, y_chest - 0.32, torso_z - 0.14), (0.0, y_chest - 0.24, torso_z - 0.26), 0.20, 0.14, "mane", "mane", segs=6)
        for sx, sy in ((0.22, y_chest + 0.06), (-0.22, y_chest + 0.06), (0.18, y_rump - 0.06), (-0.18, y_rump - 0.06)):
            body.sphere((sx, sy, torso_z - 0.02), 0.095, 0.095, 0.095, "main", segs=8, rings=5)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.22, y_chest + 0.06),
        ("arm_r", True, -1, 0.22, y_chest + 0.06),
        ("leg_l", False, 1, 0.19, y_rump - 0.06),
        ("leg_r", False, -1, 0.19, y_rump - 0.06),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.082, 0.045, "main", "dark", hoof=True)

    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        for mid_x, arc_x, arc_z in ((-0.24, -0.38, 0.74), (0.02, -0.01, 0.90), (0.25, 0.40, 0.64)):
            pts_t = [
                (0.0, y_rump + 0.09, torso_z + 0.06),
                (mid_x, y_rump + 0.30, torso_z + 0.24),
                (arc_x * 1.15, y_rump + 0.48, arc_z * 0.88),
                (arc_x, y_rump + 0.54, arc_z),
            ]
            L.catmull_tube(body, pts_t, [(0.026, 0.026), (0.018, 0.018), (0.014, 0.014), (0.012, 0.012)], segs=6, samples=2, pal_fn="mane", cap_start="main", cap_end="mane")
            tip_p = Vector((arc_x, y_rump + 0.54, arc_z))
            body.sphere(tip_p + Vector((0.0, 0.03, 0.04)), 0.056, 0.064, 0.064, "tuft", segs=8, rings=5)
            body.fur_plume(pts_t[-2], pts_t[-1], (arc_x * 0.92, y_rump + 0.62, arc_z + 0.15), 0.12, 0.085, "tuft", "tuft", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.16), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.08)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.09, torso_z + 0.06), (0.0, y_rump + 0.52, 0.82)),
        ("Arm.L", "Body", (0.22, y_chest + 0.06, torso_z), (0.22, y_chest + 0.06, 0.02)),
        ("Arm.R", "Body", (-0.22, y_chest + 0.06, torso_z), (-0.22, y_chest + 0.06, 0.02)),
        ("Leg.L", "Root", (0.19, y_rump - 0.06, torso_z), (0.19, y_rump - 0.06, 0.02)),
        ("Leg.R", "Root", (-0.19, y_rump - 0.06, torso_z), (-0.19, y_rump - 0.06, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. gyaradosjoe (#130)
# --------------------------------------------------------------------------------------
def build_gyarados_v23(spec: dict):
    head_c = (0.0, -0.14, 0.90)
    head_r = (0.185, 0.172, 0.160)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"crest": "#4da0f0", "belly": "#f4e6b8", "fin": "#f2f6fb", "jaw": "#d94e5a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Iconic trident blue head-crest sweeping UP and backward (no flat vertical wall)
        L.curved_blade(
            body,
            (0.0, head_c[1] + 0.04, head_c[2] + 0.12),
            (0.0, head_c[1] + 0.08, head_c[2] + 0.30),
            (0.0, head_c[1] + 0.22, head_c[2] + 0.44),
            0.095, 0.11, 0.028, "crest", "dark", up_hint=Vector((0, -1, 0)),
        )
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.11 * side, head_c[1] + 0.04, head_c[2] + 0.10),
                (0.24 * side, head_c[1] + 0.10, head_c[2] + 0.26),
                (0.32 * side, head_c[1] + 0.24, head_c[2] + 0.36),
                0.088, 0.095, 0.024, "crest", "dark", up_hint=Vector((0, -1, 0)),
            )
            # Sweeping cheek fins
            L.curved_blade(
                body,
                (0.15 * side, head_c[1] + 0.02, head_c[2] - 0.02),
                (0.32 * side, head_c[1] + 0.10, head_c[2] + 0.04),
                (0.42 * side, head_c[1] + 0.22, head_c[2] - 0.02),
                0.09, 0.075, 0.020, "fin", "crest", up_hint=Vector((0, 0, 1)),
            )
            # Iconic flowing cream-white whiskers curving wide down-forward
            L.catmull_tube(
                body,
                [
                    (0.13 * side, head_c[1] - 0.10, head_c[2] - 0.06),
                    (0.28 * side, head_c[1] - 0.16, head_c[2] - 0.12),
                    (0.40 * side, head_c[1] - 0.12, head_c[2] - 0.24),
                    (0.36 * side, head_c[1] - 0.04, head_c[2] - 0.36),
                ],
                [(0.022, 0.022), (0.018, 0.018), (0.012, 0.012), (0.005, 0.005)],
                segs=6, samples=2, pal_fn="belly", cap_start="belly", cap_end="belly",
            )
        # Subtle lower jaw rim under Joe's chin (non-clipping)
        body.sphere((0.0, head_c[1] - 0.07, head_c[2] - 0.13), 0.13, 0.095, 0.046, "jaw", segs=10, rings=5)

    # Dynamic S-coiled sea-dragon body rising from coiled base
    coil_pts = [
        Vector((0.0, -0.10, 0.78)),
        Vector((0.0, -0.02, 0.62)),
        Vector((0.12, 0.16, 0.44)),
        Vector((0.02, 0.34, 0.26)),
        Vector((-0.24, 0.26, 0.16)),
        Vector((-0.28, -0.04, 0.14)),
        Vector((0.04, -0.18, 0.16)),
        Vector((0.32, -0.02, 0.19)),
        Vector((0.38, 0.28, 0.28)),
        Vector((0.30, 0.50, 0.46)),
    ]
    coil_rads = [
        (0.145, 0.135), (0.155, 0.145), (0.165, 0.152), (0.155, 0.145), (0.142, 0.132),
        (0.128, 0.118), (0.115, 0.108), (0.098, 0.092), (0.076, 0.072), (0.044, 0.040),
    ]
    with L.mat_slot(body, "matte"):
        pts_s, _ = _coil_serpent_loft(
            body, coil_pts, coil_rads, "main", "belly", segs=12, samples=2,
            tag_fn=lambda t: "head" if t < 0.16 else ("body" if t < 0.65 else "tail"),
        )
        # Cream ribbed belly segments along upper neck front
        body.tag = "body"
        for rz, ry in ((0.70, -0.17), (0.60, -0.12), (0.50, -0.03), (0.40, 0.09)):
            body.sphere((0.02, ry, rz), 0.115, 0.045, 0.032, "belly", segs=10, rings=4)
        # Blue-white dorsal fin crests along back spine
        for idx in (2, 6, 10, 14):
            if idx < len(pts_s):
                bp = pts_s[idx] + Vector((0.0, 0.08, 0.10))
                tp = bp + Vector((0.0, 0.16, 0.18))
                body.tag = "body" if idx < 11 else "tail"
                L.curved_blade(body, bp, (bp + tp) * 0.5 + Vector((0, 0.02, 0.04)), tp, 0.12, 0.08, 0.022, "fin", "crest", up_hint=Vector((1, 0, 0)))

        # Wide fanned white tail fin at end of coil
        body.tag = "tail"
        tbase = coil_pts[-1]
        for ang_off, ln in ((-0.42, 0.24), (0.0, 0.30), (0.42, 0.24)):
            tp = tbase + Vector((math.sin(ang_off) * ln, 0.18, math.cos(ang_off) * ln * 0.85))
            L.curved_blade(body, tbase, (tbase + tp) * 0.5, tp, 0.10, 0.12, 0.018, "fin", "crest", up_hint=Vector((1, 0, 0)))

    bones = [
        ("Root", None, (0.0, 0.05, 0.14), (0.0, 0.10, 0.32)),
        ("Body", "Root", (0.0, 0.10, 0.32), (0.0, -0.04, 0.72)),
        ("Head", "Body", (0.0, -0.04, 0.72), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.04, -0.18, 0.16), (0.30, 0.50, 0.46)),
        ("Arm.L", "Body", (0.14, 0.0, 0.62), (0.28, 0.10, 0.62)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.62), (-0.28, 0.10, 0.62)),
        ("Leg.L", "Root", (0.22, 0.05, 0.18), (0.32, 0.05, 0.08)),
        ("Leg.R", "Root", (-0.22, 0.05, 0.18), (-0.32, 0.05, 0.08)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. eeveejoe (#133)
# --------------------------------------------------------------------------------------
def build_eevee_v23(spec: dict):
    head_c = (0.0, -0.26, 0.58)
    head_r = (0.158, 0.146, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"ruff": "#f8edd2", "ear_in": "#5a371d"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.b6a_fox_ear(body, (0.095, head_c[1] + 0.01, head_c[2] + 0.10), side, 0.34, 0.105, 0.165, 0.07, "main", "ear_in", bow=0.02)
        # Soft forehead fur tuft
        body.fur_plume((0.0, head_c[1] - 0.05, head_c[2] + 0.115), (0.0, head_c[1] - 0.09, head_c[2] + 0.165), (0.0, head_c[1] - 0.02, head_c[2] + 0.21), 0.09, 0.045, "main", "main", segs=5)

    _eevee_quad_body(body, head_c, head_r, torso_z=0.30, y_chest=-0.16, y_rump=0.22, rx_chest=0.20, rz_chest=0.17, rx_mid=0.17, rz_mid=0.15, rx_rump=0.19, rz_rump=0.17, pal_main="main", pal_neck="ruff", pal_foot="main", leg_r_top=0.062, leg_r_bot=0.036)

    # Lush multi-layered cream neck ruff wrapping chest & shoulders
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        L.b6a_fur_ruff(body, (0.0, -0.18, 0.42), 0.155, 0.145, [(14, 0.17, 0.095, 0.01, -0.10, 0.0, 0.25), (10, 0.13, 0.088, 0.06, -0.05, math.pi / 10, 0.18)], "ruff", "ruff", tag="body")
        body.sphere((0.0, -0.22, 0.36), 0.19, 0.15, 0.14, "ruff", segs=12, rings=6)

    # Big fluffy fox tail with jagged cream tip
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        t_pts = [Vector((0.0, 0.26, 0.32)), Vector((0.0, 0.42, 0.44)), Vector((0.0, 0.54, 0.62)), Vector((0.0, 0.58, 0.78))]
        L.catmull_tube(body, t_pts, [(0.088, 0.082), (0.145, 0.132), (0.155, 0.138), (0.055, 0.048)], segs=9, samples=2, pal_pos_fn=lambda k, i, c, p: "ruff" if p.z > 0.56 else "main", cap_start="main", cap_end="ruff")
        for sd in (-1.0, 0.0, 1.0):
            body.fur_plume((0.03 * sd, 0.54, 0.64), (0.07 * sd, 0.59, 0.75), (0.04 * sd, 0.56, 0.88), 0.10, 0.065, "ruff", "ruff", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.16, 0.38)),
        ("Head", "Body", (0.0, -0.16, 0.38), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.32), (0.0, 0.56, 0.72)),
        ("Arm.L", "Body", (0.14, -0.12, 0.30), (0.14, -0.12, 0.02)),
        ("Arm.R", "Body", (-0.14, -0.12, 0.30), (-0.14, -0.12, 0.02)),
        ("Leg.L", "Root", (0.12, 0.20, 0.30), (0.12, 0.20, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.20, 0.30), (-0.12, 0.20, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. vaporeonjoe (#134)
# --------------------------------------------------------------------------------------
def build_vaporeon_v23(spec: dict):
    head_c = (0.0, -0.26, 0.60)
    head_r = (0.155, 0.142, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"fin_cream": "#f6eac2", "collar": "#f6f9fd"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Central cream forehead fin + wide webbed mermaid ear fins
        L.curved_blade(body, (0.0, head_c[1] + 0.02, head_c[2] + 0.11), (0.0, head_c[1] + 0.08, head_c[2] + 0.26), (0.0, head_c[1] + 0.18, head_c[2] + 0.36), 0.055, 0.08, 0.018, "fin_cream", "dark", up_hint=Vector((0, -1, 0)))
        for side in (1, -1):
            L.curved_blade(body, (0.11 * side, head_c[1] + 0.01, head_c[2] + 0.04), (0.28 * side, head_c[1] + 0.06, head_c[2] + 0.14), (0.40 * side, head_c[1] + 0.14, head_c[2] + 0.22), 0.13, 0.16, 0.018, "fin_cream", "dark", up_hint=Vector((0, 0, 1)))

    _eevee_quad_body(body, head_c, head_r, torso_z=0.31, y_chest=-0.16, y_rump=0.25, rx_chest=0.20, rz_chest=0.17, rx_mid=0.175, rz_mid=0.155, rx_rump=0.195, rz_rump=0.17, pal_main="main", pal_neck="main", pal_foot="main", leg_r_top=0.060, leg_r_bot=0.036)

    # Crisp white pleated mermaid fin-frill collar
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        L.b6a_pleat_fin_collar(body, (0.0, -0.18, 0.45), 0.155, 0.145, "collar", "collar", n=16, tag="body")
        # Dorsal navy ridge fins along the back
        for fy, fz, fl in ((-0.04, 0.47, 0.10), (0.08, 0.46, 0.11), (0.20, 0.45, 0.10)):
            L.curved_blade(body, (0.0, fy, fz), (0.0, fy + 0.04, fz + fl * 0.65), (0.0, fy + 0.08, fz + fl), 0.07, 0.045, 0.018, "dark", "dark", up_hint=Vector((1, 0, 0)))

    # Sweeping curved mermaid tail ending in twin crescent fluke fins
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        t_pts = [Vector((0.0, 0.27, 0.31)), Vector((0.0, 0.44, 0.28)), Vector((0.0, 0.62, 0.34)), Vector((0.0, 0.72, 0.48))]
        L.catmull_tube(body, t_pts, [(0.135, 0.125), (0.108, 0.098), (0.078, 0.070), (0.042, 0.038)], segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        tip = t_pts[-1]
        for side in (1, -1):
            L.curved_blade(body, tip, tip + Vector((0.14 * side, 0.10, 0.08)), tip + Vector((0.26 * side, 0.04, 0.16)), 0.10, 0.13, 0.018, "main", "dark", up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.03, 0.12), (0.0, 0.03, 0.31)),
        ("Body", "Root", (0.0, 0.03, 0.31), (0.0, -0.16, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.40), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.25, 0.31), (0.0, 0.72, 0.48)),
        ("Arm.L", "Body", (0.14, -0.12, 0.31), (0.14, -0.12, 0.02)),
        ("Arm.R", "Body", (-0.14, -0.12, 0.31), (-0.14, -0.12, 0.02)),
        ("Leg.L", "Root", (0.13, 0.23, 0.31), (0.13, 0.23, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.23, 0.31), (-0.13, 0.23, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. jolteonjoe (#135)
# --------------------------------------------------------------------------------------
def build_jolteon_v23(spec: dict):
    head_c = (0.0, -0.26, 0.60)
    head_r = (0.155, 0.142, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"ruff": "#fbfaf2", "ear_in": "#3b2c10"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.b6a_fox_ear(body, (0.095, head_c[1] + 0.01, head_c[2] + 0.10), side, 0.36, 0.096, 0.185, 0.09, "main", "ear_in", bow=0.01)
        # Sharp forehead crest spikes
        body.cone((0.0, head_c[1] - 0.04, head_c[2] + 0.10), (0.0, head_c[1] + 0.06, head_c[2] + 0.24), 0.056, "main", segs=4)

    _eevee_quad_body(body, head_c, head_r, torso_z=0.31, y_chest=-0.16, y_rump=0.22, rx_chest=0.195, rz_chest=0.165, rx_mid=0.165, rz_mid=0.145, rx_rump=0.185, rz_rump=0.16, pal_main="main", pal_neck="ruff", pal_foot="main", leg_r_top=0.058, leg_r_bot=0.032)

    body.tag = "body"
    with L.mat_slot(body, "matte"):
        L.b6a_spike_ruff(body, (0.0, -0.18, 0.43), 0.145, 0.135, [(14, 0.22, 0.062, 0.02, -0.09, 0.0, 0.28), (10, 0.16, 0.052, 0.07, -0.04, math.pi / 10, 0.20)], "ruff", tag="body")
        # Sharp yellow back lightning-fur spikes
        for side in (-1, 0, 1):
            for fy, fl in ((-0.04, 0.18), (0.10, 0.21), (0.20, 0.24)):
                bp = Vector((0.075 * side, fy, 0.44))
                tp = bp + Vector((0.09 * side, 0.18, fl * 0.72))
                body.cone(bp, tp, 0.058, "main", segs=4)

    # Bursting spiky yellow tail fan
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        for dx, dy, dz in ((-0.16, 0.24, 0.12), (-0.08, 0.30, 0.22), (0.0, 0.34, 0.26), (0.08, 0.30, 0.22), (0.16, 0.24, 0.12), (-0.11, 0.28, 0.04), (0.11, 0.28, 0.04)):
            body.cone((0.0, 0.24, 0.34), (dx, 0.24 + dy, 0.34 + dz), 0.072, "main", segs=4)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, 0.31)),
        ("Body", "Root", (0.0, 0.02, 0.31), (0.0, -0.16, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.40), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.34), (0.0, 0.56, 0.58)),
        ("Arm.L", "Body", (0.13, -0.12, 0.31), (0.13, -0.12, 0.02)),
        ("Arm.R", "Body", (-0.13, -0.12, 0.31), (-0.13, -0.12, 0.02)),
        ("Leg.L", "Root", (0.12, 0.20, 0.31), (0.12, 0.20, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.20, 0.31), (-0.12, 0.20, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. flareonjoe (#136)
# --------------------------------------------------------------------------------------
def build_flareon_v23(spec: dict):
    head_c = (0.0, -0.26, 0.60)
    head_r = (0.158, 0.146, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"mane": "#f7dc84", "ear_in": "#5c2010"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.b6a_fox_ear(body, (0.095, head_c[1] + 0.01, head_c[2] + 0.10), side, 0.34, 0.102, 0.175, 0.07, "main", "ear_in", bow=0.02)
        # Signature golden-cream forehead flame tuft sweeping back
        body.fur_plume((0.0, head_c[1] - 0.04, head_c[2] + 0.11), (0.0, head_c[1] + 0.02, head_c[2] + 0.24), (0.0, head_c[1] + 0.14, head_c[2] + 0.30), 0.115, 0.068, "mane", "mane", segs=6)

    _eevee_quad_body(body, head_c, head_r, torso_z=0.31, y_chest=-0.16, y_rump=0.23, rx_chest=0.21, rz_chest=0.175, rx_mid=0.18, rz_mid=0.155, rx_rump=0.195, rz_rump=0.17, pal_main="main", pal_neck="mane", pal_foot="main", leg_r_top=0.064, leg_r_bot=0.036)

    # Voluminous fluffy golden flame mane around neck & chest
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        L.b6a_fur_ruff(body, (0.0, -0.18, 0.43), 0.17, 0.16, [(16, 0.20, 0.11, 0.02, -0.11, 0.0, 0.28), (10, 0.15, 0.098, 0.07, -0.05, math.pi / 10, 0.20)], "mane", "mane", tag="body")
        body.sphere((0.0, -0.22, 0.36), 0.21, 0.17, 0.16, "mane", segs=12, rings=6)

    # Huge billowing golden flame tail curving high behind
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        t_pts = [Vector((0.0, 0.25, 0.33)), Vector((0.0, 0.42, 0.46)), Vector((0.0, 0.56, 0.68)), Vector((0.0, 0.50, 0.88))]
        L.catmull_tube(body, t_pts, [(0.115, 0.105), (0.195, 0.175), (0.205, 0.180), (0.055, 0.048)], segs=10, samples=2, pal_fn="mane", cap_start="main", cap_end="mane")
        for sd, h in ((-0.10, 0.94), (0.0, 1.02), (0.10, 0.94)):
            body.fur_plume((sd * 0.6, 0.52, 0.68), (sd * 1.1, 0.56, 0.84), (sd * 0.8, 0.46, h), 0.14, 0.085, "mane", "mane", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, 0.31)),
        ("Body", "Root", (0.0, 0.02, 0.31), (0.0, -0.16, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.40), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.25, 0.33), (0.0, 0.54, 0.86)),
        ("Arm.L", "Body", (0.14, -0.12, 0.31), (0.14, -0.12, 0.02)),
        ("Arm.R", "Body", (-0.14, -0.12, 0.31), (-0.14, -0.12, 0.02)),
        ("Leg.L", "Root", (0.12, 0.21, 0.31), (0.12, 0.21, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.21, 0.31), (-0.12, 0.21, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 8. porygonjoe (#137) — razor-sharp faceted geometric origami-polygon bird!
# --------------------------------------------------------------------------------------
def build_porygon_v23(spec: dict):
    head_c = (0.0, -0.205, 0.62)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"pink": "#e64f78", "cyan": "#42c8dc", "cyan_hi": "#78e8f6"},
        face_mode="flush",
        flush_c=head_c,
        flush_r=(0.145, 0.095, 0.135),
        flush_scale=(0.82, 0.78),
        flush_tag="head",
        flush_rim="pink",
        flush_rim_width=0.014,
        flush_protrude=0.010,
    )

    # Angular origami polygonal head prism (NO round pink sphere!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        _poly_prism(
            body,
            (0.0, -0.14, 0.62),
            [(-0.155, -0.07), (0.155, -0.07), (0.18, 0.08), (0.10, 0.20), (-0.10, 0.20), (-0.18, 0.08)],
            -0.11, 0.16, "pink", "pink", "cyan",
        )
        # Sharp faceted geometric crown wedge
        body.cone((0.0, -0.04, 0.76), (0.0, 0.06, 0.88), 0.115, "pink", segs=4)
        # Iconic cyan triangular geometric beak/bill projecting forward below Joe's face
        beak_base = [Vector((-0.105, -0.19, 0.56)), Vector((0.105, -0.19, 0.56)), Vector((0.085, -0.19, 0.45)), Vector((-0.085, -0.19, 0.45))]
        beak_tip = [Vector((-0.045, -0.44, 0.50)), Vector((0.045, -0.44, 0.50)), Vector((0.032, -0.44, 0.45)), Vector((-0.032, -0.44, 0.45))]
        body.loft([beak_base, beak_tip], "cyan", closed=True, cap_start="cyan", cap_end="cyan_hi")
        # Angular cyan geometric cheek facets
        for side in (1, -1):
            body.box((0.17 * side, -0.06, 0.56), 0.035, 0.09, 0.08, "cyan", rot_euler=(0.0, 0.25 * side, 0.2 * side))

    # Crisp angular origami torso: pink upper prism + cyan faceted breast/belly wedge
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        r_top = [Vector((-0.17, -0.10, 0.50)), Vector((0.17, -0.10, 0.50)), Vector((0.20, 0.14, 0.50)), Vector((0.0, 0.24, 0.50)), Vector((-0.20, 0.14, 0.50))]
        r_mid = [Vector((-0.22, -0.22, 0.34)), Vector((0.22, -0.22, 0.34)), Vector((0.24, 0.14, 0.34)), Vector((0.0, 0.30, 0.34)), Vector((-0.24, 0.14, 0.34))]
        r_bot = [Vector((-0.14, -0.16, 0.18)), Vector((0.14, -0.16, 0.18)), Vector((0.16, 0.14, 0.18)), Vector((0.0, 0.22, 0.18)), Vector((-0.16, 0.14, 0.18))]
        body.loft([r_bot, r_mid, r_top], lambda _k, idx: "cyan" if idx in (0, 4) else "pink", cap_start="cyan", cap_end="pink")
        # Sharp cyan chest keel prism protruding cleanly in front
        body.cone((0.0, -0.18, 0.34), (0.0, -0.34, 0.26), 0.145, "cyan_hi", segs=4)

    # Angular cyan origami tail fin shooting sharply upward
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        tb = [Vector((-0.055, 0.20, 0.34)), Vector((0.055, 0.20, 0.34)), Vector((0.04, 0.32, 0.34)), Vector((-0.04, 0.32, 0.34))]
        tt = [Vector((-0.025, 0.36, 0.80)), Vector((0.025, 0.36, 0.80)), Vector((0.015, 0.42, 0.80)), Vector((-0.015, 0.42, 0.80))]
        body.loft([tb, tt], "cyan", closed=True, cap_start="cyan", cap_end="cyan_hi")

    # Blocky polygonal cyan side feet seated seamlessly inside torso hips
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            body.box((0.18 * side, -0.02, 0.24), 0.105, 0.19, 0.12, "cyan", rot_euler=(0.14, 0.10 * side, -0.18 * side))
            body.box((0.21 * side, -0.12, 0.14), 0.092, 0.17, 0.11, "cyan_hi", rot_euler=(0.0, 0.0, -0.18 * side))

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.08, 0.52)),
        ("Head", "Body", (0.0, -0.08, 0.52), (0.0, -0.16, 0.78)),
        ("Tail", "Body", (0.0, 0.20, 0.34), (0.0, 0.40, 0.78)),
        ("Arm.L", "Body", (0.18, 0.0, 0.40), (0.26, 0.0, 0.40)),
        ("Arm.R", "Body", (-0.18, 0.0, 0.40), (-0.26, 0.0, 0.40)),
        ("Leg.L", "Root", (0.12, -0.02, 0.25), (0.21, -0.12, 0.10)),
        ("Leg.R", "Root", (-0.12, -0.02, 0.25), (-0.21, -0.12, 0.10)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c, hover_z=0.04)


# --------------------------------------------------------------------------------------
# 9. omanytejoe (#138)
# --------------------------------------------------------------------------------------
def build_omanyte_v23(spec: dict):
    head_c = (0.0, -0.22, 0.38)
    head_r = (0.168, 0.155, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"shell": "#e8dcb8", "stripe": "#b59a68", "rim": "#8e7346"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Large wide ribbed spiral ammonite shell rising boldly behind Joe
    _ammonite_shell(body, Vector((0.0, 0.10, 0.48)), outer_r=0.34, width=0.22, pal_main="shell", pal_stripe="stripe", pal_rim="rim", spikes=False)

    # Rounded blue squid mantle collar around face
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.10, 0.36), 0.21, 0.19, 0.18, "main", segs=12, rings=6)

    # 10 plump curled sky-blue tentacles fanning forward & out
    with L.mat_slot(body, "matte"):
        for i in range(5):
            ang = 0.22 + i * 0.32
            for side in (1, -1):
                body.tag = "arm_l" if (side > 0 and i < 2) else ("arm_r" if (side < 0 and i < 2) else ("leg_l" if side > 0 else "leg_r"))
                bx = (0.06 + i * 0.042) * side
                by = -0.20 + i * 0.055
                L.catmull_tube(
                    body,
                    [
                        (bx, by, 0.26),
                        (bx + math.sin(ang) * 0.16 * side, by - 0.12 + i * 0.05, 0.18),
                        (bx + math.sin(ang) * 0.26 * side, by - 0.18 + i * 0.08, 0.10),
                        (bx + math.sin(ang) * 0.22 * side, by - 0.24 + i * 0.08, 0.16 if i % 2 == 0 else 0.08),
                    ],
                    [(0.052, 0.048), (0.044, 0.040), (0.030, 0.028), (0.014, 0.014)],
                    segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main",
                )

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, 0.10, 0.56)),
        ("Head", "Body", (0.0, -0.10, 0.36), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.42), (0.0, 0.44, 0.52)),
        ("Arm.L", "Body", (0.10, -0.12, 0.30), (0.34, -0.28, 0.14)),
        ("Arm.R", "Body", (-0.10, -0.12, 0.30), (-0.34, -0.28, 0.14)),
        ("Leg.L", "Root", (0.09, -0.06, 0.30), (0.32, 0.02, 0.10)),
        ("Leg.R", "Root", (-0.09, -0.06, 0.30), (-0.32, 0.02, 0.10)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 10. omastarjoe (#139)
# --------------------------------------------------------------------------------------
def build_omastar_v23(spec: dict):
    head_c = (0.0, -0.24, 0.40)
    head_r = (0.172, 0.158, 0.150)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"shell": "#e8dcc0", "stripe": "#aa8f5e", "rim": "#7d643c", "beak": "#2b2420"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
    )

    # Larger spiked spiral ammonite shell
    _ammonite_shell(body, Vector((0.0, 0.12, 0.54)), outer_r=0.39, width=0.25, pal_main="shell", pal_stripe="stripe", pal_rim="rim", spikes=True, pal_spike="horn")

    body.tag = "body"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.10, 0.36), 0.23, 0.22, 0.20, "main", segs=12, rings=6)
        # Signature fierce beak collar rim seated solidly into mantle directly beneath Joe's chin
        body.sphere((0.0, -0.21, 0.25), 0.102, 0.092, 0.082, "horn", segs=10, rings=5)
        body.sphere((0.0, -0.25, 0.25), 0.064, 0.058, 0.054, "beak", segs=8, rings=4)

    # Longer sweeping curled tentacles
    with L.mat_slot(body, "matte"):
        for i in range(5):
            ang = 0.24 + i * 0.34
            for side in (1, -1):
                body.tag = "arm_l" if (side > 0 and i < 2) else ("arm_r" if (side < 0 and i < 2) else ("leg_l" if side > 0 else "leg_r"))
                bx = (0.07 + i * 0.046) * side
                by = -0.20 + i * 0.058
                L.catmull_tube(
                    body,
                    [
                        (bx, by, 0.26),
                        (bx + math.sin(ang) * 0.20 * side, by - 0.14 + i * 0.06, 0.18),
                        (bx + math.sin(ang) * 0.34 * side, by - 0.22 + i * 0.10, 0.10),
                        (bx + math.sin(ang) * 0.30 * side, by - 0.28 + i * 0.12, 0.20 if i % 2 == 0 else 0.08),
                    ],
                    [(0.056, 0.050), (0.046, 0.042), (0.032, 0.028), (0.014, 0.014)],
                    segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main",
                )

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, 0.12, 0.62)),
        ("Head", "Body", (0.0, -0.10, 0.38), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.46), (0.0, 0.50, 0.58)),
        ("Arm.L", "Body", (0.10, -0.12, 0.31), (0.40, -0.32, 0.14)),
        ("Arm.R", "Body", (-0.10, -0.12, 0.31), (-0.40, -0.32, 0.14)),
        ("Leg.L", "Root", (0.10, -0.06, 0.31), (0.38, 0.04, 0.10)),
        ("Leg.R", "Root", (-0.10, -0.06, 0.31), (-0.38, 0.04, 0.10)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 11. kabutojoe (#140)
# --------------------------------------------------------------------------------------
def build_kabuto_v23(spec: dict):
    head_c = (0.0, -0.22, 0.19)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"shell": "#9e6632", "seam": "#6c421c", "under": "#181414", "leg": "#e6bc58"},
        face_mode="flush",
        flush_c=head_c,
        flush_r=(0.145, 0.095, 0.090),
        flush_scale=(0.80, 0.72),
        flush_tag="body",
        flush_rim="under",
        flush_rim_width=0.014,
        flush_protrude=0.008,
    )

    body.tag = "body"
    sec = core.Sec(
        [
            (0.11, 0.00, 0.30, 0.27, 0.30),
            (0.19, 0.01, 0.31, 0.27, 0.31),
            (0.28, 0.02, 0.27, 0.23, 0.27),
            (0.35, 0.03, 0.19, 0.16, 0.19),
            (0.40, 0.04, 0.08, 0.07, 0.08),
        ],
        pf=0.96,
        pb=1.04,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 16) for z in sec.z], "shell", cap_start="under", cap_end="shell")
        # Crisp dark ventral face cavity recessed neatly under shell overhang
        body.sphere((0.0, -0.04, 0.175), 0.25, 0.21, 0.095, "under", segs=12, rings=6)
        # Characteristic dark spots on trilobite carapace dome
        for sx, sy, sz in ((-0.11, -0.10, 0.335), (0.11, -0.10, 0.335), (-0.17, 0.08, 0.31), (0.17, 0.08, 0.31)):
            body.sphere((sx, sy, sz), 0.028, 0.028, 0.018, "seam", segs=7, rings=4)
        # Subtle dorsal center ridge
        for ry, rz in ((-0.08, 0.34), (0.04, 0.385), (0.16, 0.345)):
            body.sphere((0.0, ry, rz), 0.036, 0.055, 0.022, "seam", segs=6, rings=4)

    # 4 curled ochre underside scythe legs clearly visible below dome
    for side, tag_f, tag_b in ((1, "arm_l", "leg_l"), (-1, "arm_r", "leg_r")):
        body.tag = tag_f
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.18 * side, -0.12, 0.14), (0.26 * side, -0.20, 0.09), (0.20 * side, -0.28, 0.04)],
                [(0.034, 0.032), (0.028, 0.026), (0.014, 0.012)],
                segs=6, samples=2, pal_fn="leg", cap_start="under", cap_end="leg",
            )
        body.tag = tag_b
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.18 * side, 0.10, 0.14), (0.26 * side, 0.14, 0.08), (0.22 * side, 0.22, 0.03)],
                [(0.034, 0.032), (0.028, 0.026), (0.014, 0.012)],
                segs=6, samples=2, pal_fn="leg", cap_start="under", cap_end="leg",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.18)),
        ("Body", "Root", (0.0, 0.0, 0.18), (0.0, 0.0, 0.36)),
        ("Head", "Body", (0.0, -0.10, 0.18), (0.0, head_c[1], head_c[2] + 0.08)),
        ("Tail", "Body", (0.0, 0.18, 0.18), (0.0, 0.32, 0.16)),
        ("Arm.L", "Body", (0.18, -0.12, 0.14), (0.22, -0.26, 0.04)),
        ("Arm.R", "Body", (-0.18, -0.12, 0.14), (-0.22, -0.26, 0.04)),
        ("Leg.L", "Root", (0.18, 0.10, 0.14), (0.22, 0.22, 0.03)),
        ("Leg.R", "Root", (-0.18, 0.10, 0.14), (-0.22, 0.22, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 12. kabutopsjoe (#141) — sleek crescent helmet (NO wide flat pancake!) + bone scythes
# --------------------------------------------------------------------------------------
def build_kabutops_v23(spec: dict):
    head_c = (0.0, -0.10, 0.88)
    head_r = (0.155, 0.145, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"carapace": "#9d6836", "dark": "#38251a", "belly": "#dfd0b0", "scythe": "#f5f0dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="carapace",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
    )

    # Iconic swept-back curved crescent fossil-mantis helmet (clean arched curve, NOT pancake!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.0, head_c[1] - 0.02, head_c[2] + 0.12),
                (0.22 * side, head_c[1] + 0.06, head_c[2] + 0.14),
                (0.36 * side, head_c[1] + 0.24, head_c[2] + 0.05),
                0.15, 0.11, 0.038, "carapace", "dark", up_hint=Vector((0, 0, 1)),
            )
        # Sleek central helmet dome ridge sweeping back
        L.curved_blade(
            body,
            (0.0, head_c[1] - 0.04, head_c[2] + 0.12),
            (0.0, head_c[1] + 0.08, head_c[2] + 0.19),
            (0.0, head_c[1] + 0.22, head_c[2] + 0.14),
            0.16, 0.12, 0.045, "carapace", "dark", up_hint=Vector((0, 0, 1)),
        )

    # Predatory armored torso with ribbed cream belly & dark chitin back
    body.tag = "body"
    sec = core.Sec(
        [
            (0.34, 0.04, 0.12, 0.11, 0.12),
            (0.46, 0.02, 0.17, 0.14, 0.16),
            (0.60, -0.02, 0.20, 0.15, 0.18),
            (0.74, -0.05, 0.16, 0.13, 0.15),
            (0.84, -0.08, 0.10, 0.09, 0.10),
        ],
        pf=0.90,
        pb=1.05,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 12) for z in sec.z], "carapace", cap_start="dark", cap_end="carapace")
        # Segmented cream armored chest plates
        for rz, rw in ((0.64, 0.145), (0.54, 0.135), (0.45, 0.115)):
            body.sphere((0.0, -0.14, rz), rw, 0.055, 0.052, "belly", segs=10, rings=5)
        # Sharp dorsal spine ridges down back
        for rz in (0.70, 0.58, 0.46):
            body.cone((0.0, 0.12, rz), (0.0, 0.28, rz + 0.08), 0.052, "dark", segs=5)
        # Armored shoulder pauldrons
        for side in (1, -1):
            body.sphere((0.18 * side, -0.02, 0.68), 0.075, 0.070, 0.070, "dark", segs=8, rings=5)

    # Dramatic long curved bone-white mantis scythes
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.19 * side, -0.02, 0.68))
        el = Vector((0.36 * side, -0.08, 0.62))
        wr = Vector((0.32 * side, -0.22, 0.54))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, el, wr], [(0.052, 0.048), (0.048, 0.044), (0.042, 0.038)], segs=7, samples=2, pal_fn="carapace", cap_start="dark", cap_end="dark")
        with L.mat_slot(body, "horn"):
            L.curved_blade(
                body,
                wr,
                Vector((0.36 * side, -0.30, 0.34)),
                Vector((0.20 * side, -0.26, 0.12)),
                0.088, 0.068, 0.022, "scythe", "belly", up_hint=Vector((1, 0, 0)),
            )

    # Sturdy digitigrade fossil-mantis legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.12 * side, 0.02, 0.38), (0.20 * side, -0.05, 0.22), (0.16 * side, 0.02, 0.10), (0.18 * side, -0.06, 0.028)],
                [(0.072, 0.068), (0.058, 0.054), (0.042, 0.040), (0.044, 0.036)],
                segs=7, samples=2, pal_fn="carapace", cap_start="dark", cap_end="dark",
            )
            body.cone((0.18 * side, -0.06, 0.03), (0.18 * side, -0.16, 0.008), 0.026, "scythe", segs=5)

    # Sharp tapered fossil tail
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        L.catmull_tube(body, [(0.0, 0.12, 0.40), (0.0, 0.28, 0.32), (0.0, 0.44, 0.24)], [(0.095, 0.088), (0.056, 0.052), (0.012, 0.012)], segs=7, samples=2, pal_fn="carapace", cap_start="dark", cap_end="dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, 0.38)),
        ("Body", "Root", (0.0, 0.02, 0.38), (0.0, -0.06, 0.76)),
        ("Head", "Body", (0.0, -0.06, 0.76), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.12, 0.40), (0.0, 0.44, 0.24)),
        ("Arm.L", "Body", (0.19, -0.02, 0.68), (0.34, -0.24, 0.36)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.68), (-0.34, -0.24, 0.36)),
        ("Leg.L", "Root", (0.12, 0.02, 0.38), (0.18, -0.06, 0.03)),
        ("Leg.R", "Root", (-0.12, 0.02, 0.38), (-0.18, -0.06, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 13. aerodactyljoe (#142) — dynamic angled soaring pterosaur wings!
# --------------------------------------------------------------------------------------
def build_aerodactyl_v23(spec: dict):
    head_c = (0.0, -0.14, 0.72)
    head_r = (0.150, 0.140, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"wing": "#7e4694", "stone": "#9c91aa", "dark": "#6d627d", "claw": "#f0ebe0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="stone",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
    )

    # Sharp swept-back pterosaur head crest + jagged lower jaw rim
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        L.curved_blade(
            body,
            (0.0, head_c[1] + 0.02, head_c[2] + 0.10),
            (0.0, head_c[1] + 0.18, head_c[2] + 0.22),
            (0.0, head_c[1] + 0.36, head_c[2] + 0.28),
            0.10, 0.08, 0.030, "stone", "dark", up_hint=Vector((0, 0, 1)),
        )
        for side in (1, -1):
            body.cone((0.085 * side, head_c[1] + 0.02, head_c[2] + 0.08), (0.18 * side, head_c[1] + 0.18, head_c[2] + 0.20), 0.044, "stone", segs=5)
        body.cone((0.0, head_c[1] - 0.10, head_c[2] - 0.135), (0.0, head_c[1] - 0.28, head_c[2] - 0.17), 0.072, "stone", segs=5)

    body.tag = "body"
    sec = core.Sec(
        [
            (0.32, 0.02, 0.12, 0.11, 0.12),
            (0.46, -0.02, 0.18, 0.15, 0.17),
            (0.60, -0.06, 0.16, 0.13, 0.15),
            (0.70, -0.10, 0.10, 0.09, 0.10),
        ],
        pf=0.92,
        pb=1.04,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 12) for z in sec.z], "stone", cap_start="dark", cap_end="stone")

    # Dynamic SOARING angled pterosaur wings (sweeping UP dramatically, NOT flat glider!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.16 * side, -0.02, 0.56))
        wr = Vector((0.46 * side, -0.08, 0.78))
        tip = Vector((0.88 * side, 0.14, 1.04))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, wr, tip], [(0.052, 0.048), (0.040, 0.036), (0.014, 0.012)], segs=7, samples=2, pal_fn="stone", cap_start="stone", cap_end="stone")
            # Sculpted wing membrane panels connecting wing arm down to flank
            flank = Vector((0.15 * side, 0.02, 0.38))
            m1 = Vector((0.36 * side, 0.06, 0.54))
            m2 = Vector((0.62 * side, 0.16, 0.68))
            body.bevel_plate([sh, wr, m1, flank], 0.020, "wing", "wing", "dark", bevel=0.14)
            body.bevel_plate([wr, tip, m2, m1], 0.018, "wing", "wing", "dark", bevel=0.14)
            # 3-clawed wrist thumb jutting upward
            for dx, dz in ((-0.04, 0.11), (0.0, 0.13), (0.04, 0.10)):
                body.cone(wr, wr + Vector((dx * side, -0.06, dz)), 0.020, "claw", segs=5)

    # Clawed hind legs tucked gracefully for soaring pose
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.11 * side, 0.02, 0.36), (0.16 * side, -0.06, 0.22), (0.14 * side, -0.10, 0.10)],
                [(0.064, 0.058), (0.046, 0.042), (0.034, 0.032)],
                segs=7, samples=2, pal_fn="stone", cap_start="stone", cap_end="dark",
            )
            body.cone((0.14 * side, -0.10, 0.10), (0.14 * side, -0.19, 0.04), 0.022, "claw", segs=5)

    # Long tapered pterosaur tail ending in sharp spade/arrow tip
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        t_tip = Vector((0.0, 0.64, 0.24))
        L.catmull_tube(body, [(0.0, 0.10, 0.36), (0.0, 0.34, 0.30), t_tip], [(0.072, 0.066), (0.040, 0.036), (0.018, 0.016)], segs=7, samples=2, pal_fn="stone", cap_start="stone", cap_end="stone")
        body.bevel_plate(
            [t_tip + Vector((0, -0.06, 0)), t_tip + Vector((0.11, 0.04, 0)), t_tip + Vector((0, 0.18, 0)), t_tip + Vector((-0.11, 0.04, 0))],
            0.024, "stone", "dark", "dark", bevel=0.18,
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.08, 0.66)),
        ("Head", "Body", (0.0, -0.08, 0.66), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.10, 0.36), (0.0, 0.64, 0.24)),
        ("Arm.L", "Body", (0.16, -0.02, 0.56), (0.86, 0.14, 1.02)),
        ("Arm.R", "Body", (-0.16, -0.02, 0.56), (-0.86, 0.14, 1.02)),
        ("Leg.L", "Root", (0.11, 0.02, 0.36), (0.14, -0.10, 0.10)),
        ("Leg.R", "Root", (-0.11, 0.02, 0.36), (-0.14, -0.10, 0.10)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.10)


# --------------------------------------------------------------------------------------
# 14. snorlaxjoe (#143) — massively broad plump cozy titan!
# --------------------------------------------------------------------------------------
def build_snorlax_v23(spec: dict):
    head_c = (0.0, -0.12, 0.84)
    head_r = (0.205, 0.185, 0.175)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"cream": "#f7eed6", "pad": "#a48466"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            body.cone((0.145 * side, head_c[1] + 0.02, head_c[2] + 0.12), (0.21 * side, head_c[1] + 0.02, head_c[2] + 0.28), 0.088, "main", segs=7)

    # Massively broad plump cozy body + big smooth domed cream belly
    body.tag = "body"
    sec = core.Sec(
        [
            (0.08, 0.02, 0.34, 0.30, 0.32),
            (0.24, 0.01, 0.44, 0.39, 0.40),
            (0.42, 0.00, 0.46, 0.41, 0.41),
            (0.60, -0.02, 0.39, 0.35, 0.35),
            (0.74, -0.06, 0.25, 0.23, 0.24),
        ],
        pf=0.98,
        pb=1.02,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 16) for z in sec.z], "main", cap_start="dark", cap_end="main")
        # Big broad smooth cream belly oval emerging cleanly on front
        body.sphere((0.0, -0.15, 0.41), 0.345, 0.295, 0.315, "cream", segs=16, rings=10)

    # Plump cozy arms held gently outward/forward with cream claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.38 * side, -0.02, 0.56), (0.50 * side, -0.10, 0.46), (0.48 * side, -0.22, 0.40)],
                [(0.125, 0.118), (0.118, 0.112), (0.105, 0.100)],
                segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="main",
            )
            body.sculpted_claw_hand(Vector((0.48 * side, -0.22, 0.40)), Vector((0.0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.092, "main", "cream", fingers=3)

    # Big round padded forward-facing cream feet with brown pads & 3 claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            body.sphere((0.26 * side, -0.20, 0.145), 0.155, 0.135, 0.165, "cream", segs=12, rings=8)
            body.sphere((0.26 * side, -0.325, 0.135), 0.072, 0.024, 0.072, "pad", segs=10, rings=5)
            for cx, cz in ((-0.075, 0.255), (0.0, 0.275), (0.075, 0.255)):
                body.cone((0.26 * side + cx, -0.26, cz), (0.26 * side + cx * 1.15, -0.31, cz + 0.065), 0.032, "cream", segs=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.06, 0.72)),
        ("Head", "Body", (0.0, -0.06, 0.72), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.36, 0.24), (0.0, 0.48, 0.24)),
        ("Arm.L", "Body", (0.38, -0.02, 0.56), (0.48, -0.22, 0.40)),
        ("Arm.R", "Body", (-0.38, -0.02, 0.56), (-0.48, -0.22, 0.40)),
        ("Leg.L", "Root", (0.26, -0.10, 0.20), (0.26, -0.26, 0.06)),
        ("Leg.R", "Root", (-0.26, -0.10, 0.20), (-0.26, -0.26, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15. articunojoe (#144) — regal Ice Legendary Bird!
# --------------------------------------------------------------------------------------
def build_articuno_v23(spec: dict):
    head_c = (0.0, -0.08, 0.84)
    head_r = (0.148, 0.138, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"ice": "#9ad8ff", "chest": "#eef8ff", "leg": "#6a7e94"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
    )

    # Sleek swept-back 3-point ice crest (NOT a vertical wall behind Joe!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for dx, dz, ln in ((-0.09, 0.22, 0.26), (0.0, 0.26, 0.30), (0.09, 0.22, 0.26)):
            L.curved_blade(
                body,
                (dx * 0.4, head_c[1] + 0.02, head_c[2] + 0.10),
                (dx * 0.8, head_c[1] + 0.14, head_c[2] + dz),
                (dx * 1.2, head_c[1] + 0.28, head_c[2] + ln),
                0.068, 0.056, 0.022, "ice", "dark", up_hint=Vector((0, 0, 1)),
            )

    body.tag = "body"
    sec = core.Sec(
        [
            (0.32, 0.02, 0.11, 0.10, 0.11),
            (0.46, 0.00, 0.19, 0.16, 0.18),
            (0.62, -0.02, 0.20, 0.17, 0.18),
            (0.74, -0.05, 0.12, 0.11, 0.12),
        ],
        pf=0.94,
        pb=1.04,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 12) for z in sec.z], "main", cap_start="dark", cap_end="main")
        # Plush frosted-white fluffy chest breastplate
        body.sphere((0.0, -0.14, 0.56), 0.175, 0.115, 0.175, "chest", segs=12, rings=7)

    # Broad majestic soaring ice-blue wings with layered primary feathers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            _feathered_wing(
                body,
                Vector((0.16, 0.0, 0.62)),
                Vector((0.38, 0.06, 0.78)),
                Vector((0.62, 0.10, 0.94)),
                Vector((0.88, 0.16, 1.06)),
                side, "main", "dark", pal_accent="ice", n_primaries=5, spread=0.28, feather_len=0.30, thick=0.022,
            )

    # Graceful slender crane legs with talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [(0.10 * side, 0.0, 0.36), (0.12 * side, -0.02, 0.18), (0.12 * side, -0.04, 0.04)], [(0.046, 0.042), (0.028, 0.026), (0.026, 0.024)], segs=7, samples=2, pal_fn="leg", cap_start="main", cap_end="leg")
            for dx in (-0.04, 0.0, 0.04):
                body.cone((0.12 * side, -0.04, 0.04), (0.12 * side + dx, -0.14, 0.012), 0.018, "leg", segs=4)

    # Long flowing sinuous sky-blue ribbon tail looping gracefully
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            [(0.0, 0.14, 0.38), (0.0, 0.42, 0.28), (0.14, 0.66, 0.18), (0.0, 0.80, 0.34), (-0.14, 0.68, 0.50)],
            [(0.088, 0.026), (0.095, 0.022), (0.085, 0.018), (0.064, 0.014), (0.018, 0.008)],
            segs=8, samples=3, pal_fn="ice", cap_start="main", cap_end="ice",
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.06, 0.72)),
        ("Head", "Body", (0.0, -0.06, 0.72), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.38), (0.0, 0.72, 0.32)),
        ("Arm.L", "Body", (0.16, 0.0, 0.62), (0.86, 0.16, 1.04)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.62), (-0.86, 0.16, 1.04)),
        ("Leg.L", "Root", (0.10, 0.0, 0.36), (0.12, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.36), (-0.12, -0.04, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# 16. zapdosjoe (#145) — jagged double-layered black/gold lightning wings!
# --------------------------------------------------------------------------------------
def build_zapdos_v23(spec: dict):
    head_c = (0.0, -0.08, 0.82)
    head_r = (0.152, 0.140, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"bolt": "#f8d436", "blk": "#1a1c24", "leg": "#d9981c"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="bolt",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Sharp electric spiky crown tufts radiating backward-up
        for dx, dz in ((-0.16, 0.20), (-0.08, 0.28), (0.0, 0.32), (0.08, 0.28), (0.16, 0.20)):
            body.cone((dx * 0.45, head_c[1] + 0.02, head_c[2] + 0.09), (dx * 1.4, head_c[1] + 0.14, head_c[2] + dz), 0.056, "bolt", segs=4)

    body.tag = "body"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.0, 0.56), 0.21, 0.19, 0.22, "bolt", segs=12, rings=7)
        # Jagged spiky yellow chest ruff
        for i in range(10):
            ang = -math.pi * 0.88 + i * (math.pi * 0.76 / 9)
            b = Vector((math.cos(ang) * 0.17, -0.10, 0.52))
            t = Vector((math.cos(ang) * 0.30, -0.18, 0.34))
            body.cone(b, t, 0.064, "bolt", segs=4)

    # Double-layered jagged black & electric-yellow lightning wings!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            # Rear black lightning spikes
            for idx, (ex, ey, ez, ln) in enumerate(((0.40, 0.08, 0.72, 0.38), (0.64, 0.12, 0.86, 0.44), (0.50, 0.10, 0.58, 0.34), (0.34, 0.08, 0.46, 0.28))):
                bp = Vector((0.16 * side, 0.04, 0.58 + (0.04 if idx < 2 else -0.06)))
                tp = Vector(((ex + ln * 0.75) * side, ey + 0.06, ez + (0.06 if idx < 2 else -0.12)))
                body.cone(bp, tp, 0.095, "blk", segs=4)
            # Front bright electric-yellow razor spikes layered over black
            for idx, (ex, ey, ez, ln) in enumerate(((0.36, 0.0, 0.72, 0.34), (0.56, 0.02, 0.84, 0.38), (0.44, 0.02, 0.58, 0.28))):
                bp = Vector((0.16 * side, -0.02, 0.58 + (0.04 if idx < 2 else -0.04)))
                tp = Vector(((ex + ln * 0.65) * side, ey + 0.02, ez + (0.05 if idx < 2 else -0.08)))
                body.cone(bp, tp, 0.088, "bolt", segs=4)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [(0.11 * side, 0.0, 0.38), (0.14 * side, -0.02, 0.18), (0.14 * side, -0.04, 0.04)], [(0.048, 0.044), (0.030, 0.028), (0.028, 0.024)], segs=7, samples=2, pal_fn="leg", cap_start="bolt", cap_end="leg")
            for dx in (-0.045, 0.0, 0.045):
                body.cone((0.14 * side, -0.04, 0.04), (0.14 * side + dx, -0.14, 0.012), 0.018, "leg", segs=4)

    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        for dx, dz in ((-0.14, 0.16), (0.0, 0.10), (0.14, 0.16)):
            body.cone((0.0, 0.14, 0.42), (dx, 0.50, dz), 0.075, "blk", segs=4)
            body.cone((0.0, 0.12, 0.44), (dx * 0.85, 0.44, dz + 0.08), 0.068, "bolt", segs=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.06, 0.70)),
        ("Head", "Body", (0.0, -0.06, 0.70), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.42), (0.0, 0.48, 0.22)),
        ("Arm.L", "Body", (0.16, 0.0, 0.58), (0.86, 0.12, 0.88)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.58), (-0.86, 0.12, 0.88)),
        ("Leg.L", "Root", (0.11, 0.0, 0.38), (0.14, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.38), (-0.14, -0.04, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# 17. moltresjoe (#146) — golden crane + blazing sculpted flame wings/crest/tail!
# --------------------------------------------------------------------------------------
def build_moltres_v23(spec: dict):
    head_c = (0.0, -0.08, 0.84)
    head_r = (0.146, 0.136, 0.130)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"gold": "#f4c038", "fire_out": "#e24a1c", "fire_in": "#fbd044", "leg": "#cf7222"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="gold",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
    )

    # Dynamic swept-back blazing flame head crest (NOT flat vertical red wall!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for dx, dy, dz in ((-0.07, 0.24, 0.24), (0.0, 0.30, 0.30), (0.07, 0.24, 0.24)):
            body.fur_plume((dx * 0.4, head_c[1] + 0.03, head_c[2] + 0.10), (dx * 0.8, head_c[1] + dy * 0.55, head_c[2] + dz * 0.72), (dx * 1.1, head_c[1] + dy, head_c[2] + dz), 0.078, 0.044, "fire_out", "fire_in", segs=5)

    body.tag = "body"
    sec = core.Sec(
        [
            (0.32, 0.02, 0.11, 0.10, 0.11),
            (0.46, 0.00, 0.18, 0.15, 0.17),
            (0.62, -0.02, 0.18, 0.15, 0.16),
            (0.75, -0.05, 0.11, 0.10, 0.11),
        ],
        pf=0.94,
        pb=1.04,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 12) for z in sec.z], "gold", cap_start="gold", cap_end="gold")

    # Sweeping multi-layered blazing sculpted flame wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            _feathered_wing(
                body,
                Vector((0.15, 0.0, 0.62)),
                Vector((0.38, 0.06, 0.78)),
                Vector((0.64, 0.10, 0.94)),
                Vector((0.90, 0.16, 1.06)),
                side, "fire_out", "fire_in", pal_accent="fire_in", n_primaries=5, spread=0.30, feather_len=0.32, thick=0.026,
            )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [(0.10 * side, 0.0, 0.36), (0.12 * side, -0.02, 0.18), (0.12 * side, -0.04, 0.04)], [(0.046, 0.042), (0.028, 0.026), (0.026, 0.024)], segs=7, samples=2, pal_fn="leg", cap_start="gold", cap_end="leg")
            for dx in (-0.04, 0.0, 0.04):
                body.cone((0.12 * side, -0.04, 0.04), (0.12 * side + dx, -0.14, 0.012), 0.018, "leg", segs=4)

    # Cascading sculpted flame tail plumes
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        for dx, dy, dz in ((-0.12, 0.56, 0.42), (0.0, 0.66, 0.52), (0.12, 0.56, 0.42)):
            body.fur_plume((0.0, 0.14, 0.38), (dx * 0.6, 0.38, 0.32), (dx, dy, dz), 0.12, 0.068, "fire_out", "fire_in", segs=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.06, 0.72)),
        ("Head", "Body", (0.0, -0.06, 0.72), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.38), (0.0, 0.64, 0.48)),
        ("Arm.L", "Body", (0.15, 0.0, 0.62), (0.88, 0.16, 1.04)),
        ("Arm.R", "Body", (-0.15, 0.0, 0.62), (-0.88, 0.16, 1.04)),
        ("Leg.L", "Root", (0.10, 0.0, 0.36), (0.12, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.36), (-0.12, -0.04, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# 18. dratinijoe (#147)
# --------------------------------------------------------------------------------------
def build_dratini_v23(spec: dict):
    head_c = (0.0, -0.10, 0.72)
    head_r = (0.168, 0.156, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"belly": "#f5f7fc", "wing": "#ffffff"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Cute 3-scallop white ear-wings angled outward-back
            for k, (dy, dz, ln) in enumerate(((0.08, 0.18, 0.22), (0.12, 0.10, 0.18), (0.14, 0.02, 0.14))):
                L.curved_blade(
                    body,
                    (0.13 * side, head_c[1] + 0.02, head_c[2] + 0.02),
                    (0.24 * side, head_c[1] + dy * 0.55, head_c[2] + dz * 0.55),
                    ((0.18 + ln) * side, head_c[1] + dy, head_c[2] + dz),
                    0.062, 0.056, 0.016, "wing", "wing", up_hint=Vector((0, 0, 1)),
                )

    pts = [
        Vector((0.0, -0.06, 0.60)),
        Vector((0.0, -0.02, 0.42)),
        Vector((0.06, 0.12, 0.24)),
        Vector((-0.08, 0.24, 0.13)),
        Vector((-0.24, 0.08, 0.12)),
        Vector((-0.14, -0.14, 0.11)),
        Vector((0.12, -0.16, 0.10)),
        Vector((0.28, 0.02, 0.09)),
        Vector((0.26, 0.20, 0.08)),
    ]
    rads = [
        (0.115, 0.110), (0.122, 0.116), (0.126, 0.118), (0.118, 0.112), (0.108, 0.102),
        (0.094, 0.088), (0.078, 0.072), (0.056, 0.052), (0.022, 0.020),
    ]
    with L.mat_slot(body, "matte"):
        _coil_serpent_loft(body, pts, rads, "main", "belly", segs=12, samples=2, tag_fn=lambda t: "head" if t < 0.16 else ("body" if t < 0.60 else "tail"))

    bones = [
        ("Root", None, (0.0, 0.04, 0.10), (0.0, 0.04, 0.26)),
        ("Body", "Root", (0.0, 0.04, 0.26), (0.0, -0.04, 0.60)),
        ("Head", "Body", (0.0, -0.04, 0.60), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (-0.14, -0.14, 0.11), (0.26, 0.20, 0.08)),
        ("Arm.L", "Body", (0.12, 0.0, 0.48), (0.22, 0.05, 0.48)),
        ("Arm.R", "Body", (-0.12, 0.0, 0.48), (-0.22, 0.05, 0.48)),
        ("Leg.L", "Root", (0.16, 0.04, 0.12), (0.24, 0.04, 0.06)),
        ("Leg.R", "Root", (-0.16, 0.04, 0.12), (-0.24, 0.04, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


# --------------------------------------------------------------------------------------
# 19. dragonairjoe (#148)
# --------------------------------------------------------------------------------------
def build_dragonair_v23(spec: dict):
    head_c = (0.0, -0.08, 0.88)
    head_r = (0.156, 0.144, 0.138)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"belly": "#f5f8ff", "wing": "#ffffff", "orb": "#2266dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Small sleek white forehead horn
        body.cone((0.0, head_c[1] - 0.02, head_c[2] + 0.11), (0.0, head_c[1] + 0.04, head_c[2] + 0.25), 0.036, "wing", segs=6)
        # Feathered sweeping white head-wings
        for side in (1, -1):
            for k, (dy, dz, ln) in enumerate(((0.10, 0.26, 0.28), (0.14, 0.16, 0.24), (0.16, 0.06, 0.18))):
                L.curved_blade(
                    body,
                    (0.12 * side, head_c[1] + 0.02, head_c[2] + 0.03),
                    (0.28 * side, head_c[1] + dy * 0.55, head_c[2] + dz * 0.55),
                    ((0.18 + ln) * side, head_c[1] + dy, head_c[2] + dz),
                    0.072, 0.068, 0.018, "wing", "wing", up_hint=Vector((0, 0, 1)),
                )

    pts = [
        Vector((0.0, -0.06, 0.76)),
        Vector((0.0, -0.02, 0.56)),
        Vector((0.06, 0.12, 0.34)),
        Vector((-0.10, 0.26, 0.16)),
        Vector((-0.28, 0.08, 0.12)),
        Vector((-0.12, -0.18, 0.11)),
        Vector((0.16, -0.16, 0.11)),
        Vector((0.34, 0.06, 0.14)),
        Vector((0.30, 0.30, 0.28)),
        Vector((0.18, 0.44, 0.48)),
    ]
    rads = [
        (0.105, 0.100), (0.112, 0.106), (0.118, 0.112), (0.112, 0.106), (0.102, 0.096),
        (0.088, 0.084), (0.074, 0.070), (0.056, 0.052), (0.036, 0.034), (0.018, 0.016),
    ]
    with L.mat_slot(body, "matte"):
        _coil_serpent_loft(body, pts, rads, "main", "belly", segs=12, samples=2, tag_fn=lambda t: "head" if t < 0.14 else ("body" if t < 0.58 else "tail"))

    # Glossy cobalt-blue crystal pearl orbs at throat & tail tip
    with L.mat_slot(body, "gloss"):
        body.tag = "body"
        body.sphere((0.0, -0.14, 0.68), 0.064, 0.064, 0.064, "orb", segs=12, rings=8)
        body.tag = "tail"
        body.sphere((0.24, 0.38, 0.38), 0.062, 0.062, 0.062, "orb", segs=12, rings=8)
        body.sphere((0.18, 0.45, 0.49), 0.054, 0.054, 0.054, "orb", segs=12, rings=8)

    bones = [
        ("Root", None, (0.0, 0.04, 0.10), (0.0, 0.04, 0.28)),
        ("Body", "Root", (0.0, 0.04, 0.28), (0.0, -0.04, 0.74)),
        ("Head", "Body", (0.0, -0.04, 0.74), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (-0.12, -0.18, 0.11), (0.18, 0.45, 0.49)),
        ("Arm.L", "Body", (0.12, 0.0, 0.60), (0.24, 0.06, 0.60)),
        ("Arm.R", "Body", (-0.12, 0.0, 0.60), (-0.24, 0.06, 0.60)),
        ("Leg.L", "Root", (0.18, 0.04, 0.12), (0.28, 0.04, 0.06)),
        ("Leg.R", "Root", (-0.18, 0.04, 0.12), (-0.28, 0.04, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


# --------------------------------------------------------------------------------------
# 20. mewjoe (#151) — sleek floating cat-like pink body + big hind feet + looped tail!
# --------------------------------------------------------------------------------------
def build_mew_v23(spec: dict):
    head_c = (0.0, -0.10, 0.68)
    head_r = (0.158, 0.148, 0.140)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"pink": "#f7aec8", "belly": "#fde8f0", "ear_in": "#d682a4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="pink",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.b6a_fox_ear(body, (0.095, head_c[1] + 0.01, head_c[2] + 0.09), side, 0.21, 0.092, 0.145, 0.01, "pink", "ear_in", bow=0.02)

    body.tag = "body"
    sec = core.Sec(
        [
            (0.28, 0.02, 0.10, 0.09, 0.10),
            (0.38, 0.00, 0.15, 0.135, 0.145),
            (0.49, -0.02, 0.14, 0.125, 0.135),
            (0.58, -0.06, 0.09, 0.085, 0.090),
        ],
        pf=0.95,
        pb=1.02,
    )
    with L.mat_slot(body, "matte"):
        body.loft([sec.ring(z, 12) for z in sec.z], "pink", cap_start="pink", cap_end="pink")
        body.sphere((0.0, -0.10, 0.42), 0.115, 0.068, 0.115, "belly", segs=10, rings=6)

    # Delicate small forepaws curled forward
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.12 * side, -0.02, 0.50), (0.20 * side, -0.10, 0.44), (0.14 * side, -0.18, 0.40)],
                [(0.042, 0.040), (0.036, 0.034), (0.028, 0.026)],
                segs=7, samples=2, pal_fn="pink", cap_start="pink", cap_end="pink",
            )

    # Signature large oval hind feet angled gracefully downward-back
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [(0.10 * side, 0.0, 0.34), (0.16 * side, -0.02, 0.22), (0.14 * side, -0.08, 0.08)],
                [(0.068, 0.062), (0.058, 0.050), (0.046, 0.032)],
                segs=8, samples=2, pal_fn="pink", cap_start="pink", cap_end="pink",
            )
            body.sphere((0.14 * side, -0.10, 0.075), 0.058, 0.095, 0.036, "pink", segs=8, rings=5)

    # Iconic long sinuous looped cat tail ending in bulbous rounded tip
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        t_pts = [
            Vector((0.0, 0.12, 0.34)),
            Vector((0.06, 0.34, 0.30)),
            Vector((0.18, 0.54, 0.48)),
            Vector((0.16, 0.50, 0.80)),
            Vector((-0.02, 0.30, 0.94)),
            Vector((-0.14, 0.14, 0.84)),
        ]
        L.catmull_tube(body, t_pts, [(0.036, 0.034), (0.028, 0.026), (0.024, 0.022), (0.024, 0.022), (0.028, 0.026), (0.042, 0.038)], segs=8, samples=2, pal_fn="pink", cap_start="pink", cap_end="pink")
        body.sphere(t_pts[-1], 0.052, 0.058, 0.050, "pink", segs=8, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.06, 0.56)),
        ("Head", "Body", (0.0, -0.06, 0.56), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.12, 0.34), (0.16, 0.50, 0.78)),
        ("Arm.L", "Body", (0.12, -0.02, 0.50), (0.14, -0.18, 0.40)),
        ("Arm.R", "Body", (-0.12, -0.02, 0.50), (-0.14, -0.18, 0.40)),
        ("Leg.L", "Root", (0.10, 0.0, 0.34), (0.14, -0.08, 0.08)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.34), (-0.14, -0.08, 0.08)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c, hover_z=0.08)


V23_B6_BUILDERS = {
    "pinsirjoe": build_pinsir_v23,
    "taurosjoe": build_tauros_v23,
    "gyaradosjoe": build_gyarados_v23,
    "eeveejoe": build_eevee_v23,
    "vaporeonjoe": build_vaporeon_v23,
    "jolteonjoe": build_jolteon_v23,
    "flareonjoe": build_flareon_v23,
    "porygonjoe": build_porygon_v23,
    "omanytejoe": build_omanyte_v23,
    "omastarjoe": build_omastar_v23,
    "kabutojoe": build_kabuto_v23,
    "kabutopsjoe": build_kabutops_v23,
    "aerodactyljoe": build_aerodactyl_v23,
    "snorlaxjoe": build_snorlax_v23,
    "articunojoe": build_articuno_v23,
    "zapdosjoe": build_zapdos_v23,
    "moltresjoe": build_moltres_v23,
    "dratinijoe": build_dratini_v23,
    "dragonairjoe": build_dragonair_v23,
    "mewjoe": build_mew_v23,
}
