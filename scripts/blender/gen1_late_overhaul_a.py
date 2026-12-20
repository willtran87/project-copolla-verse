"""Overhaul A builders for Batch 4 & 5 Gen 1 Copollamons (#081-#125).

Exposes `OVERHAUL_A_BUILDERS: dict[str, callable(spec)]` hooked into
`blender.gen1_custom_late._get_v15_overrides()`.

All builders enforce:
- Flat-shaded low-poly geometry (`use_smooth = False`)
- Zero unintentional floating parts (only haunterjoe hands & koffing/weezing gas puffs)
- Bilateral symmetry on symmetric species
- Flush/sculpted Joe face(s) (x2/x3/x6 where specified)
- Standard 8-bone armature with Idle, Walk, Attack, Hit NLA clips
"""

from __future__ import annotations

import math
from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


def _beveled_orb(part: core.Part, c: tuple[float, float, float], r: float, pal: str = "main", seam_pal: str = "steel_dk"):
    """Crisp low-poly sphere."""
    part.sphere(c, r, r, r, pal, segs=16, rings=10)


def _u_magnet(
    part: core.Part,
    attach: tuple[float, float, float],
    side: int,
    scale: float,
    pal_steel: str,
    pal_red: str,
    pal_blue: str,
    tilt_deg: float = 0.0,
):
    """Crisp symmetric U-shaped horseshoe magnet rooted into orb at `attach`."""
    rad = math.radians(tilt_deg)
    ct, st = math.cos(rad), math.sin(rad)

    def xform(lx: float, ly: float, lz: float) -> Vector:
        rx = lx * side * scale
        ry = ly * scale
        rz = lz * scale
        # Tilt in X-Z plane
        tx = rx * ct - rz * st
        tz = rx * st + rz * ct
        return Vector((attach[0] + tx, attach[1] + ry, attach[2] + tz))

    # Build crisp U-bend with 7 stations from top tip (+Z) around bend to bottom tip (-Z)
    # Top tip = Red ("hi"), Bottom tip = Blue ("dark") (mirrored cleanly on both sides)
    pts = [
        xform(0.145, 0.0, 0.115),   # 0: top pole tip
        xform(0.085, 0.0, 0.115),   # 1: top pole root
        xform(0.025, 0.0, 0.095),   # 2: top bend
        xform(0.000, 0.0, 0.000),   # 3: center spine (rooted in orb)
        xform(0.025, 0.0, -0.095),  # 4: bottom bend
        xform(0.085, 0.0, -0.115),  # 5: bottom pole root
        xform(0.145, 0.0, -0.115),  # 6: bottom pole tip
    ]
    r_bar = 0.032 * scale
    rings = []
    for k, p in enumerate(pts):
        if k == 0 or k == 1:
            tangent = Vector((side * ct, 0.0, st)).normalized()
        elif k == 5 or k == 6:
            tangent = Vector((-side * ct, 0.0, -st)).normalized()
        else:
            p_prev = pts[max(0, k - 1)]
            p_next = pts[min(len(pts) - 1, k + 1)]
            tangent = (p_next - p_prev).normalized()
        up = Vector((0.0, 1.0, 0.0))
        side_v = tangent.cross(up).normalized()
        ring = []
        for i in range(6):
            th = 2.0 * math.pi * i / 6.0
            ring.append(p + up * (math.cos(th) * r_bar * 0.85) + side_v * (math.sin(th) * r_bar))
        if side == -1:
            ring.reverse()
        rings.append(ring)

    def pal_fn(k: int, _i: int) -> str:
        if k <= 1:
            return pal_red
        if k >= 5:
            return pal_blue
        return pal_steel

    part.loft(rings, pal_fn, cap_start=pal_red, cap_end=pal_blue)
    # Root bridge into orb so zero floating gap
    part.limb([(Vector(attach) - Vector((0.035 * side * scale, 0.0, 0.0)), r_bar * 0.9, r_bar * 0.9), (pts[3], r_bar * 0.9, r_bar * 0.9)], pal_steel, segs=6)


# --------------------------------------------------------------------------------------
# 1. #081 Magnemite & #082 Magneton (crisp U-magnets + x3 Joe faces on Magneton)
# --------------------------------------------------------------------------------------
def build_magnemite_overhaul(spec: dict):
    c = (0.0, -0.02, 0.48)
    r = 0.215
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#5e7288"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.80, 0.80),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.022,
        flush_protrude=0.016,
    )
    body.tag = "body"
    with L.mat_slot(body, "metal"):
        _beveled_orb(body, c, r, "main", "steel_dk")
    L.cross_screw(body, (0.0, -0.02, c[2] + r * 0.84), (0.0, -0.02, c[2] + r + 0.075), 0.068, "horn")
    for sx in (-0.115, 0.115):
        body.cone((sx, -0.105, c[2] - r * 0.66), (sx * 1.35, -0.175, c[2] - r - 0.022), 0.044, "horn", segs=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with L.mat_slot(body, "metal"):
            _u_magnet(body, (c[0] + (r - 0.015) * side, c[1], c[2] + 0.015), side, 1.25, "horn", "hi", "dark")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, c[2])),
        ("Body", "Root", (0.0, -0.02, c[2]), (0.0, -0.02, c[2] + 0.24)),
        ("Head", "Body", (0.0, -0.05, c[2]), (0.0, -0.05, c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.16, c[2]), (0.0, 0.34, c[2])),
        ("Arm.L", "Body", (r, -0.02, c[2]), (r + 0.22, -0.02, c[2] + 0.04)),
        ("Arm.R", "Body", (-r, -0.02, c[2]), (-r - 0.22, -0.02, c[2] + 0.04)),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


def build_magneton_overhaul(spec: dict):
    c_top = (0.0, -0.02, 0.68)
    c_l = (0.205, -0.02, 0.36)
    c_r = (-0.205, -0.02, 0.36)
    r_top = 0.200
    r_sub = 0.186
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#50647a"},
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=(0.82, 0.82),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.020,
        flush_protrude=0.018,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.82, 0.82), "steel_dk", 0.018),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.82, 0.82), "steel_dk", 0.018),
        ],
    )
    with L.mat_slot(body, "metal"):
        body.tag = "body"
        _beveled_orb(body, c_top, r_top, "main", "steel_dk")
        body.limb([(c_top, 0.092, 0.092), (c_l, 0.092, 0.092)], "steel_dk", segs=8)
        body.limb([(c_top, 0.092, 0.092), (c_r, 0.092, 0.092)], "steel_dk", segs=8)
        body.limb([(c_l, 0.082, 0.082), (c_r, 0.082, 0.082)], "steel_dk", segs=8)
        body.tag = "leg_l"
        _beveled_orb(body, c_l, r_sub, "main", "steel_dk")
        body.tag = "leg_r"
        _beveled_orb(body, c_r, r_sub, "main", "steel_dk")

    body.tag = "body"
    L.cross_screw(body, (0.0, -0.02, c_top[2] + r_top * 0.84), (0.0, -0.02, c_top[2] + r_top + 0.075), 0.068, "horn")
    for tag, side in (("arm_l", 1), ("arm_r", -1)):
        body.tag = tag
        with L.mat_slot(body, "metal"):
            _u_magnet(body, (c_top[0] + (r_top - 0.015) * side, c_top[1], c_top[2] + 0.04), side, 1.12, "horn", "hi", "dark", tilt_deg=20)

    for tag, ctr, side in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        with L.mat_slot(body, "metal"):
            _u_magnet(body, (ctr[0] + (r_sub - 0.015) * side, ctr[1], ctr[2] - 0.01), side, 1.10, "horn", "hi", "dark", tilt_deg=-12)
            _u_magnet(body, (ctr[0] - 0.02 * side, ctr[1] + 0.02, ctr[2] - r_sub + 0.015), side, 0.96, "horn", "hi", "dark", tilt_deg=68)
        body.cone((ctr[0] + 0.11 * side, ctr[1] - 0.04, ctr[2] - r_sub * 0.65), (ctr[0] + 0.16 * side, ctr[1] - 0.08, ctr[2] - r_sub - 0.025), 0.044, "horn", segs=6)

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, 0.44)),
        ("Body", "Root", (0.0, -0.02, 0.44), c_top),
        ("Head", "Body", c_top, (0.0, -0.02, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.50), (0.0, 0.34, 0.50)),
        ("Arm.L", "Body", (r_top, -0.02, c_top[2]), (r_top + 0.20, -0.02, c_top[2] + 0.06)),
        ("Arm.R", "Body", (-r_top, -0.02, c_top[2]), (-r_top - 0.20, -0.02, c_top[2] + 0.06)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.50))


# --------------------------------------------------------------------------------------
# 2. #083 Farfetch'd (sleek duck + crisp leek stalk)
# --------------------------------------------------------------------------------------
def build_farfetchd_overhaul(spec: dict):
    head_c = (0.0, -0.05, 0.72)
    head_r = (0.165, 0.155, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"claw": "#f59e0b", "leek_dk": "#166534"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
    )
    body.tag = "head"
    # Dark V-brow feather mark & 3-feather crest
    body.sphere((0.0, head_c[1] - 0.06, head_c[2] + head_r[2] * 0.78), 0.11, 0.07, 0.045, "dark", segs=8, rings=4)
    for ang, h in ((-0.32, 0.13), (0.0, 0.17), (0.32, 0.13)):
        L.curved_blade(
            body,
            (math.sin(ang) * 0.02, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78),
            (math.sin(ang) * 0.06, head_c[1] + 0.07, head_c[2] + head_r[2] + h * 0.55),
            (math.sin(ang) * 0.09, head_c[1] + 0.13, head_c[2] + head_r[2] + h),
            0.036, 0.046, 0.018, "main", "dark",
        )
    # Wide flat duck bill below Joe's chin
    with L.mat_slot(body, "gloss"):
        L.sculpt_beak_ridge(body, head_c, head_r, 0.175, 0.110, "horn", drop_z=0.028, pal_under="horn")

    # Sleek rounded duck body with cream breast
    body.tag = "body"
    duck_sec = core.Sec(
        [
            (0.20, 0.04, 0.15, 0.16, 0.18),
            (0.32, 0.01, 0.22, 0.22, 0.24),
            (0.46, -0.02, 0.21, 0.21, 0.22),
            (0.58, -0.04, 0.15, 0.15, 0.16),
        ],
        pf=0.92,
        pb=1.0,
    )
    segs = 14
    front_i = {0, 1, 12, 13}
    body.loft([duck_sec.ring(z, segs) for z in duck_sec.z], lambda k, i: "hi" if (k <= 2 and i in front_i) else "main", cap_start="hi", cap_end="main")
    L.neck_bridge(body, (0.0, -0.04, 0.57), 0.115, 0.11, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Tail feathers
    body.tag = "tail"
    for ang in (-0.35, 0.0, 0.35):
        L.curved_blade(
            body,
            (math.sin(ang) * 0.04, 0.18, 0.30),
            (math.sin(ang) * 0.09, 0.32, 0.36),
            (math.sin(ang) * 0.12, 0.44, 0.44),
            0.055, 0.068, 0.020, "main", "dark", up_hint=Vector((0, 0.4, 0.9)),
        )

    # Left wing (empty) & Right wing (holding crisp layered green/white leek!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        if side == 1:
            L.curved_blade(
                body,
                (0.18, 0.0, 0.48),
                (0.32, -0.04, 0.42),
                (0.40, -0.06, 0.30),
                0.085, 0.115, 0.026, "main", "wing", up_hint=Vector((0.6, -0.3, 0.7)),
            )
        else:
            L.curved_blade(
                body,
                (-0.18, 0.0, 0.48),
                (-0.30, -0.08, 0.44),
                (-0.34, -0.15, 0.38),
                0.082, 0.105, 0.026, "main", "wing", up_hint=Vector((-0.5, -0.4, 0.7)),
            )
            # Crisp leek stalk gripped by wing
            lk_b = (-0.33, -0.13, 0.22)
            lk_m = (-0.35, -0.16, 0.50)
            lk_t = (-0.38, -0.19, 0.78)
            L.catmull_tube(body, [lk_b, lk_m, lk_t], [(0.036, 0.036), (0.034, 0.034), (0.028, 0.028)], segs=8, samples=2, pal_fn=lambda k, _i: "hi" if k <= 1 else "leaf", cap_start="hi", cap_end="leaf")
            for ang, dz in ((-0.45, 0.18), (0.0, 0.26), (0.45, 0.18)):
                L.curved_blade(
                    body,
                    lk_t,
                    (lk_t[0] + math.sin(ang) * 0.09, lk_t[1] - 0.04, lk_t[2] + dz * 0.55),
                    (lk_t[0] + math.sin(ang) * 0.16, lk_t[1] - 0.06, lk_t[2] + dz),
                    0.055, 0.082, 0.016, "leaf", "leek_dk", up_hint=Vector((0, -1, 0.4)),
                )

    # Webbed orange duck legs grounded at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        L.biped_leg(body, side, tag, 0.11, 0.22, 0.044, 0.028, "horn", pal_foot="horn", foot_size=(0.10, 0.14, 0.044))

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.02, 0.58)),
        ("Head", "Body", (0.0, -0.04, 0.58), head_c),
        ("Tail", "Body", (0.0, 0.18, 0.30), (0.0, 0.40, 0.42)),
        ("Arm.L", "Body", (0.18, 0.0, 0.48), (0.38, -0.05, 0.34)),
        ("Arm.R", "Body", (-0.18, 0.0, 0.48), (-0.34, -0.15, 0.40)),
        ("Leg.L", "Root", (0.11, 0.0, 0.22), (0.11, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.22), (-0.11, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="bird", face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. #084 Doduo & #085 Dodrio (slender ostrich legs + tufted necks + x2/x3 Joe faces)
# --------------------------------------------------------------------------------------
def build_doduo_family_overhaul(spec: dict):
    is_dodrio = spec["id"] == "dodriojoe"
    if is_dodrio:
        hip_z, body_cz, body_r = 0.66, 0.90, 0.295
        head_c = (0.0, -0.10, 1.68)
        head_r = (0.170, 0.158, 0.150)
        extras = [
            ("arm_l", (0.40, -0.13, 1.48), (0.160, 0.148, 0.142), "main", None, (0.88, 0.84)),
            ("arm_r", (-0.40, -0.13, 1.48), (0.160, 0.148, 0.142), "main", None, (0.88, 0.84)),
        ]
    else:
        hip_z, body_cz, body_r = 0.54, 0.76, 0.275
        head_c = (0.195, -0.09, 1.40)
        head_r = (0.162, 0.152, 0.144)
        extras = [("arm_l", (-0.195, -0.09, 1.24), head_r, "main", None, (0.88, 0.84))]

    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"claw": "#e2e8f0", "tail_plume": "#f2a2a0"},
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
            for side_p in (1, -1):
                p0 = (hc[0] + 0.020 * side_p, hc[1] + 0.01, hc[2] + hr[2] * 0.58)
                p1 = (hc[0] + 0.115 * side_p, hc[1] + 0.09, hc[2] + hr[2] * 0.84 + 0.16)
                p2 = (hc[0] + 0.200 * side_p, hc[1] + 0.18, hc[2] + hr[2] * 0.86 + 0.28)
                L.curved_blade(body, p0, p1, p2, 0.054, 0.068, 0.024, "dark", "dark")
        with L.mat_slot(body, "gloss"):
            L.sculpt_beak_ridge(body, hc, hr, 0.180 if is_dodrio else 0.165, 0.072 if is_dodrio else 0.066, "horn", drop_z=0.026, pal_under="hi")
            L.sculpt_beak_ridge(body, (hc[0], hc[1] + 0.01, hc[2] - 0.018), hr, 0.130 if is_dodrio else 0.118, 0.052 if is_dodrio else 0.048, "hi", drop_z=0.030, pal_under="horn")

    # Plump feathered ostrich globe body
    body.tag = "body"
    segs_b = 16
    ost_sec = core.Sec(
        [
            (body_cz - body_r * 0.96, 0.04, body_r * 0.56, body_r * 0.62, body_r * 0.66),
            (body_cz - body_r * 0.62, 0.02, body_r * 0.94, body_r * 1.00, body_r * 1.04),
            (body_cz - body_r * 0.16, 0.00, body_r * 1.12, body_r * 1.16, body_r * 1.20),
            (body_cz + body_r * 0.30, -0.01, body_r * 1.06, body_r * 1.10, body_r * 1.14),
            (body_cz + body_r * 0.70, -0.03, body_r * 0.74, body_r * 0.78, body_r * 0.82),
            (body_cz + body_r * 0.96, -0.04, body_r * 0.32, body_r * 0.34, body_r * 0.36),
        ],
        pf=0.94,
        pb=1.0,
    )
    ost_rings = [ost_sec.ring(z, segs_b) for z in ost_sec.z]
    with L.mat_slot(body, "matte"):
        body.loft(ost_rings, lambda k, _i: ("dark" if (is_dodrio and k == 0) else "main"), cap_start="dark" if is_dodrio else "main", cap_end="main")
        for i in range(10):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 10.0
            body.fur_plume(
                (math.cos(ang) * body_r * 0.86, 0.01 + math.sin(ang) * body_r * 0.90, body_cz - body_r * 0.10),
                (math.cos(ang) * body_r * 1.12, 0.01 + math.sin(ang) * body_r * 1.14, body_cz - body_r * 0.34),
                (math.cos(ang) * body_r * 0.98, 0.01 + math.sin(ang) * body_r * 1.02, body_cz - body_r * 0.62),
                0.092, 0.056, "main", "dark" if is_dodrio else "main", segs=5,
            )

    # Dodrio 3-feather pink tail fan / Doduo 3-feather tail
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        if is_dodrio:
            for ang, tilt_z in ((-0.52, 0.24), (0.0, 0.38), (0.52, 0.24)):
                p0 = Vector((math.sin(ang) * 0.06, 0.22, body_cz + 0.02))
                p1 = Vector((math.sin(ang) * 0.26, 0.52, body_cz + tilt_z * 0.55))
                p2 = Vector((math.sin(ang) * 0.44, 0.78, body_cz + tilt_z))
                L.curved_blade(body, p0, p1, p2, 0.145, 0.265, 0.036, "tail_plume", "wing", up_hint=Vector((0.0, 0.45, 0.88)))
        else:
            for ang, tilt_z in ((-0.44, 0.20), (0.0, 0.30), (0.44, 0.20)):
                p0 = (math.sin(ang) * 0.04, 0.20, body_cz + 0.02)
                p1 = (math.sin(ang) * 0.16, 0.38, body_cz + tilt_z * 0.55)
                p2 = (math.sin(ang) * 0.28, 0.54, body_cz + tilt_z)
                L.curved_blade(body, p0, p1, p2, 0.085, 0.140, 0.026, "dark", "main", up_hint=Vector((0.0, 0.45, 0.88)))

    # Slender tufted S-curved necks
    neck_color = "dark" if is_dodrio else "main"
    for h_tag, hc, _hr in head_list:
        body.tag = h_tag
        n0 = Vector((hc[0] * 0.38, -0.05, body_cz + body_r * 0.68))
        n1 = Vector((hc[0] * 0.76, -0.02, (n0.z + hc[2]) * 0.48))
        n2 = Vector((hc[0], hc[1] + 0.02, hc[2] - 0.10))
        L.catmull_tube(body, [n0, n1, n2], [(0.072, 0.072), (0.046, 0.046), (0.042, 0.042)], segs=8, samples=2, pal_fn=neck_color, cap_start=neck_color, cap_end=neck_color)
        # Neck feather tuft collar
        body.sphere(n0, 0.092, 0.088, 0.072, "main", segs=8, rings=4)

    # Slender articulated ostrich legs grounded cleanly at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = (0.145 * side, 0.02, hip_z)
        knee = (0.165 * side, -0.02, hip_z * 0.56)
        ank = (0.155 * side, 0.03, 0.065)
        body.sphere(hip, 0.082, 0.082, 0.075, "main", segs=8, rings=5)
        L.catmull_tube(body, [hip, knee, ank], [(0.048, 0.048), (0.034, 0.034), (0.028, 0.028)], segs=8, samples=2, pal_fn="hi", cap_start="main", cap_end="hi")
        # 3-toed ostrich foot grounded at z=0
        body.sphere((ank[0], ank[1], 0.032), 0.034, 0.040, 0.032, "hi", segs=8, rings=4)
        for ta, tlen in ((-0.35, 0.14), (0.0, 0.17), (0.35, 0.14)):
            tip = (ank[0] + math.sin(ta) * tlen, ank[1] - math.cos(ta) * tlen, 0.018)
            body.limb([((ank[0], ank[1] - 0.02, 0.024), 0.022, 0.020), (tip, 0.012, 0.010)], "hi", segs=6, cap_start="hi", cap_end="claw")

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, body_cz)),
        ("Body", "Root", (0.0, 0.0, body_cz), (0.0, -0.02, body_cz + 0.24)),
        ("Head", "Body", (0.0, -0.05, body_cz + 0.22), head_c),
        ("Tail", "Body", (0.0, 0.20, body_cz + 0.02), (0.0, 0.56, body_cz + 0.24)),
        ("Arm.L", "Body", (0.12, -0.05, body_cz + 0.20), extras[0][1]),
        ("Arm.R", "Body", (-0.12, -0.05, body_cz + 0.20), extras[1][1] if is_dodrio else (-0.22, -0.04, body_cz + 0.16)),
        ("Leg.L", "Root", (0.145, 0.02, hip_z), (0.155, 0.03, 0.03)),
        ("Leg.R", "Root", (-0.145, 0.02, hip_z), (-0.155, 0.03, 0.03)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="bird", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. #086 Seel & #087 Dewgong (sleek curved sea-lions + flippers + forked tail)
# --------------------------------------------------------------------------------------
def build_seal_overhaul(spec: dict):
    is_dew = spec["id"] == "dewgongjoe"
    head_c = (0.0, -0.22, 0.66 if is_dew else 0.58)
    head_r = (0.165, 0.155, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"belly": "#e6edf6"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
    )
    body.tag = "head"
    # Horn (spiral ivory on Dewgong, stubby on Seel) + cute lower snout muzzle
    if is_dew:
        body.cone((0.0, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.72), (0.0, head_c[1] - 0.14, head_c[2] + head_r[2] + 0.20), 0.042, "horn", segs=8)
    else:
        body.cone((0.0, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.72), (0.0, head_c[1] - 0.09, head_c[2] + head_r[2] + 0.09), 0.036, "horn", segs=6)
    body.sphere((0.0, head_c[1] - 0.105, head_c[2] - 0.115), 0.078, 0.065, 0.036, "hi", segs=10, rings=5)

    # Sleek arched sea-lion S-body sweeping down to belly grounded at z=0 and curving up to tail
    body.tag = "body"
    spine = [
        (Vector((0.0, -0.18, 0.56 if is_dew else 0.49)), 0.145, 0.145),
        (Vector((0.0, -0.14, 0.38 if is_dew else 0.34)), 0.215, 0.205),
        (Vector((0.0, -0.02, 0.250)), 0.235, 0.165),
        (Vector((0.0, 0.18, 0.220)), 0.210, 0.145),
        (Vector((0.0, 0.38, 0.240)), 0.155, 0.125),
    ]
    L.catmull_tube(body, [p for p, _, _ in spine], [(rx, rz) for _, rx, rz in spine], segs=14, samples=2, pal_fn=lambda k, i: "belly" if (i in (0, 1, 12, 13)) else "main", cap_start="main", cap_end="main")

    # Broad flat pectoral flippers swept symmetrically at sides
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        L.curved_blade(
            body,
            (0.18 * side, -0.08, 0.22),
            (0.34 * side, -0.12, 0.15),
            (0.46 * side, -0.04, 0.11),
            0.095, 0.135, 0.026, "main", "belly", up_hint=Vector((0.2 * side, -0.2, 0.95)),
        )

    # Upturned tapered tail + broad forked tail flukes
    body.tag = "tail"
    t_pts = [
        (Vector((0.0, 0.34, 0.16)), 0.145, 0.120),
        (Vector((0.0, 0.54, 0.24)), 0.100, 0.088),
        (Vector((0.0, 0.70, 0.38 if is_dew else 0.32)), 0.064, 0.058),
    ]
    L.catmull_tube(body, [p for p, _, _ in t_pts], [(rx, rz) for _, rx, rz in t_pts], segs=12, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    tip = t_pts[-1][0]
    for side in (1, -1):
        L.curved_blade(
            body,
            (tip.x, tip.y - 0.02, tip.z),
            (0.16 * side, tip.y + 0.12, tip.z + 0.10),
            (0.28 * side, tip.y + 0.24, tip.z + 0.20),
            0.095, 0.140, 0.022, "main", "belly", up_hint=Vector((0, 0.4, 0.9)),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.22)),
        ("Body", "Root", (0.0, 0.0, 0.22), (0.0, -0.14, 0.44)),
        ("Head", "Body", (0.0, -0.18, 0.50), head_c),
        ("Tail", "Body", (0.0, 0.34, 0.16), (0.0, 0.70, 0.38)),
        ("Arm.L", "Body", (0.18, -0.08, 0.18), (0.44, -0.06, 0.06)),
        ("Arm.R", "Body", (-0.18, -0.08, 0.18), (-0.44, -0.06, 0.06)),
        ("Leg.L", "Root", (0.12, 0.22, 0.14), (0.12, 0.22, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.22, 0.14), (-0.12, 0.22, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. #090 Shellder & #091 Cloyster (ridged bivalve + concentric spiked Cloyster)
# --------------------------------------------------------------------------------------
def build_bivalve_overhaul(spec: dict):
    is_cloy = spec["id"] == "cloysterjoe"
    cz = 0.58 if is_cloy else 0.30
    fc = (0.0, -0.06, cz + 0.02)
    fr = (0.20, 0.19, 0.19) if is_cloy else (0.18, 0.17, 0.17)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"core": "#1e1b2e", "tongue": "#f472b6", "inner_sh": "#8b78b8"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.78, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    # Dark spherical pearl core inside shell
    body.sphere((0.0, -0.02, cz), fr[0] * 1.02, fr[1] * 1.02, fr[2] * 1.02, "core", segs=14, rings=8)

    if is_cloy:
        # Sharp silver-grey front brow horn above Joe's face
        body.cone((0.0, -0.14, cz + fr[2] * 0.62), (0.0, -0.34, cz + fr[2] + 0.22), 0.054, "horn", segs=8)
        # Inner ridged lavender bivalve shell (left & right halves wrapping core)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            with L.mat_slot(body, "gloss"):
                in_rings = []
                for k, (dy, sc_r) in enumerate(((-0.08, 0.72), (0.04, 0.96), (0.18, 0.84), (0.28, 0.42))):
                    ring = []
                    for i in range(9):
                        ang = -math.pi * 0.46 + math.pi * 0.92 * i / 8.0
                        ridge = 1.0 + (0.08 if i % 2 == 0 else -0.04)
                        x = side * (0.05 + math.cos(ang) * 0.26 * sc_r * ridge)
                        z = cz + math.sin(ang) * 0.34 * sc_r * ridge
                        ring.append(Vector((x, dy, z)))
                    in_rings.append(ring)
                body.loft(in_rings, lambda _k, _i: "inner_sh", cap_start="inner_sh", cap_end="inner_sh")

                # Outer dark grey-purple spiked shell wall + radiating conical spikes
                out_rings = []
                for k, (dy, sc_r) in enumerate(((-0.02, 0.82), (0.10, 1.05), (0.24, 0.92), (0.34, 0.48))):
                    ring = []
                    for i in range(9):
                        ang = -math.pi * 0.48 + math.pi * 0.96 * i / 8.0
                        x = side * (0.08 + math.cos(ang) * 0.32 * sc_r)
                        z = cz + math.sin(ang) * 0.42 * sc_r
                        ring.append(Vector((x, dy, z)))
                    out_rings.append(ring)
                body.loft(out_rings, lambda _k, _i: "main", cap_start="main", cap_end="main")

                # 6 prominent radiating spikes per outer shell half
                for sp_ang in (-1.25, -0.75, -0.25, 0.25, 0.75, 1.25):
                    bx = side * (0.10 + math.cos(sp_ang) * 0.30)
                    bz = cz + math.sin(sp_ang) * 0.38
                    tx = side * (0.14 + math.cos(sp_ang) * 0.50)
                    tz = cz + math.sin(sp_ang) * 0.56
                    body.cone((bx, 0.08, bz), (tx, 0.12, tz), 0.056, "dark", segs=6)
        # Grounded base fin/rim at z=0.02 (connected to core via pedestal)
        body.tag = "body"
        body.limb([((0.0, 0.0, cz - 0.14), 0.12, 0.12), ((0.0, 0.04, 0.04), 0.14, 0.12)], "main", segs=10, cap_start="main", cap_end="main")
    else:
        # Shellder: top & bottom fluted purple bivalve shells hinged at back + pink tongue
        with L.mat_slot(body, "gloss"):
            for sign, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                sh_rings = []
                for k, (dy, sc) in enumerate(((-0.22, 0.78), (-0.06, 1.02), (0.14, 0.88), (0.26, 0.45))):
                    ring = []
                    for i in range(11):
                        ang = -math.pi * 0.48 + math.pi * 0.96 * i / 10.0
                        flute = 1.0 + (0.09 if i % 2 == 0 else -0.05)
                        x = math.sin(ang) * 0.27 * sc * flute
                        z = max(0.0, cz + sign * (0.05 + math.cos(ang) * 0.22 * sc * flute))
                        ring.append(Vector((x, dy, z)))
                    sh_rings.append(ring)
                body.loft(sh_rings, lambda _k, _i: "main", cap_start="main", cap_end="main")
                # Lateral shell horn/wing
                for side in (1, -1):
                    body.cone((0.20 * side, 0.0, cz + sign * 0.12), (0.34 * side, 0.05, cz + sign * 0.20), 0.048, "dark", segs=6)
        # Pink tongue sticking out below Joe's chin
        body.tag = "body"
        L.curved_blade(
            body,
            (0.0, -0.10, cz - 0.10),
            (0.0, -0.26, cz - 0.14),
            (0.0, -0.38, cz - 0.22),
            0.095, 0.110, 0.024, "tongue", "tongue", up_hint=Vector((0, 0.2, 1)),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.20)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.16)),
        ("Tail", "Body", (0.0, 0.18, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (0.16, 0.0, cz), (0.32, 0.0, cz + 0.08)),
        ("Arm.R", "Body", (-0.16, 0.0, cz), (-0.32, 0.0, cz + 0.08)),
        ("Leg.L", "Root", (0.12, 0.0, 0.16), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.16), (-0.12, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=fc)


# --------------------------------------------------------------------------------------
# 6. #093 Haunter (matte purple spiky ghost + 2 large floating 3-clawed hands)
# --------------------------------------------------------------------------------------
def build_haunter_overhaul(spec: dict):
    c = (0.0, 0.0, 0.56)
    r = (0.24, 0.22, 0.24)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"claw": "#e2d4f0"},
        face_mode="flush",
        flush_c=c,
        flush_r=r,
        flush_scale=(0.82, 0.80),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.022,
    )
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        body.sphere(c, r[0], r[1], r[2], "main", segs=14, rings=10)
        # 3 pairs of swept-back jagged ghost spikes
        for side in (1, -1):
            for sz, dy, dz, rad in ((0.22, 0.30, 0.26, 0.075), (0.26, 0.28, 0.08, 0.068), (0.20, 0.24, -0.10, 0.058)):
                body.cone((0.14 * side, 0.06, c[2] + dz * 0.4), (0.14 * side + sz * side, dy, c[2] + dz), rad, "main", segs=6)
        # Jagged lower ghost collar tapering down to z=0.08
        for i in range(6):
            ang = -math.pi * 0.8 + 2.0 * math.pi * i / 6.0
            body.cone((math.cos(ang) * 0.12, math.sin(ang) * 0.10, 0.34), (math.cos(ang) * 0.18, 0.10 + math.sin(ang) * 0.14, 0.10), 0.072, "dark", segs=5)
        # Fierce lower jaw teeth below Joe's chin
        for tx in (-0.09, -0.03, 0.03, 0.09):
            body.cone((tx, -0.19, c[2] - 0.19), (tx, -0.21, c[2] - 0.14), 0.020, "claw", segs=4)

        # EXACTLY 2 floating 3-clawed ghost hands (connected within each hand, detached from body)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            palm = (0.40 * side, -0.22, 0.36)
            body.sphere(palm, 0.078, 0.062, 0.072, "main", segs=10, rings=6)
            for fx, fz in ((-0.045, 0.06), (0.0, 0.08), (0.045, 0.06)):
                body.cone((palm[0] + fx * side, palm[1] - 0.02, palm[2] + 0.03), (palm[0] + fx * 1.4 * side, palm[1] - 0.12, palm[2] + 0.06 + fz), 0.026, "main", segs=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), c),
        ("Head", "Body", c, (0.0, -0.04, c[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.14, 0.42), (0.0, 0.32, 0.32)),
        ("Arm.L", "Body", (0.24, -0.10, 0.42), (0.40, -0.22, 0.36)),
        ("Arm.R", "Body", (-0.24, -0.10, 0.42), (-0.40, -0.22, 0.36)),
        ("Leg.L", "Root", (0.12, 0.0, 0.20), (0.12, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.20), (-0.12, 0.0, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


# --------------------------------------------------------------------------------------
# 7. #098 Krabby & #099 Kingler (MASSIVE asymmetrical LEFT pincer + crown spikes)
# --------------------------------------------------------------------------------------
def build_crab_overhaul(spec: dict):
    is_kingler = spec["id"] == "kinglerjoe"
    rx = 0.38 if is_kingler else 0.33
    ry = 0.29 if is_kingler else 0.25
    rz = 0.275 if is_kingler else 0.235
    cz = 0.37 if is_kingler else 0.32
    flush_c = (0.0, -0.012, cz + rz * 0.05)
    flush_r = (rx * 0.90, ry * 0.98, rz * 0.90)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"shell": "#e86c36"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    with L.mat_slot(body, "gloss"):
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.010, rx * 0.68, ry * 0.68, ry * 0.74),
                (cz - rz * 0.56, 0.006, rx * 0.94, ry * 0.88, ry * 0.96),
                (cz - rz * 0.14, 0.004, rx * 1.04, ry * 0.96, ry * 1.06),
                (cz + rz * 0.24, 0.006, rx * 0.98, ry * 0.92, ry * 1.02),
                (cz + rz * 0.62, 0.012, rx * 0.76, ry * 0.72, ry * 0.80),
                (cz + rz * 0.88, 0.018, rx * 0.44, ry * 0.42, ry * 0.48),
                (cz + rz * 1.02, 0.022, rx * 0.16, ry * 0.16, ry * 0.20),
            ],
            pf=0.92,
            pb=1.0,
        )
        body.loft([crab_sec.ring(z, 16) for z in crab_sec.z], lambda k, _i: "hi" if k <= 2 else "main", cap_start="hi", cap_end="main")
        for tx in (-rx * 0.54, -rx * 0.36, rx * 0.36, rx * 0.54):
            body.cone((tx, -ry * 0.80, cz - rz * 0.64), (tx, -ry * 0.84, cz - rz * 0.44), 0.024, "hi", segs=5)
        for side in (1, -1):
            body.cone((rx * 0.86 * side, 0.0, cz + 0.03), ((rx + 0.11) * side, 0.04, cz + 0.10), 0.048, "main", segs=6)
            body.cone((rx * 0.74 * side, 0.10, cz + 0.07), ((rx + 0.07) * side, 0.16, cz + 0.14), 0.040, "main", segs=6)
        if is_kingler:
            # Iconic 5-point dorsal crown spikes
            for ang_deg, h_sp, rad_sp in ((-42, 0.18, 0.046), (-20, 0.24, 0.052), (0, 0.27, 0.056), (20, 0.24, 0.052), (42, 0.18, 0.046)):
                a = math.radians(ang_deg)
                body.cone(
                    (math.sin(a) * 0.17, -0.02, cz + rz * 0.68),
                    (math.sin(a) * 0.27, 0.03, cz + rz * 0.68 + h_sp),
                    rad_sp, "main", segs=6,
                )

    # 4 jointed crab legs grounded at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.10, -0.16), (0.11, 0.17)):
            body.tag = "body"
            sock = (rx * 0.78 * side, y_off, cz - 0.06)
            body.sphere(sock, 0.072, 0.072, 0.068, "hi", segs=8, rings=5)
            body.tag = tag
            p0 = (rx * 0.80 * side, y_off, cz - 0.06)
            p1 = ((rx + 0.14) * side, y_off + tip_y * 0.35, cz + 0.07)
            p2 = ((rx + 0.24) * side, y_off + tip_y * 0.72, cz * 0.48)
            p3 = ((rx + 0.28) * side, y_off + tip_y, 0.016)
            body.limb([(p0, 0.062, 0.062), (p1, 0.054, 0.054), (p2, 0.042, 0.042), (p3, 0.022, 0.020)], "main", segs=8, cap_start="main", cap_end="dark")
            body.sphere(p1, 0.058, 0.058, 0.058, "hi", segs=8, rings=5)
            body.sphere(p2, 0.046, 0.046, 0.046, "hi", segs=8, rings=5)

    # Pincer claws: Kingler has MASSIVE asymmetrical LEFT pincer (side=1, +X, viewer's right in front view!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.78 * side, -0.02, cz + 0.03))
        body.sphere(sh, 0.072, 0.072, 0.068, "main", segs=8, rings=5)
        body.tag = tag
        is_crusher = is_kingler and side == 1
        sc = 2.55 if is_crusher else (0.88 if is_kingler else 1.22)
        el = Vector(((rx + 0.18) * side, -0.08, cz + 0.15))
        wr = Vector(((rx + 0.24) * side, -0.18, cz + 0.26 * min(1.52, sc)))
        L.catmull_tube(body, [sh, el, wr], [(0.056, 0.056), (0.052, 0.052), (0.056 * sc, 0.054 * sc)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        with L.mat_slot(body, "gloss"):
            palm_c = wr + Vector((0.0, -0.04, 0.070 * sc))
            body.sphere(palm_c, 0.095 * sc, 0.088 * sc, 0.112 * sc, "main", segs=10, rings=6)
            if is_crusher:
                for kz in (-0.10, 0.01, 0.11):
                    body.cone(palm_c + Vector((0.072 * sc, 0.02, kz)), palm_c + Vector((0.140 * sc, 0.04, kz + 0.045)), 0.048, "main", segs=6)
            for j_s, j_len in ((1, 0.19 * sc), (-1, 0.15 * sc)):
                jb = wr + Vector((0.032 * j_s * side, -0.06, 0.108 * sc))
                jm = jb + Vector((0.052 * j_s * side, -0.075, j_len * 0.55))
                jt = jb + Vector((-0.024 * j_s * side, -0.108, j_len))
                L.curved_blade(body, jb, jm, jt, 0.068 * sc, 0.078 * sc, 0.048 * sc, "main", "hi", up_hint=Vector((0, -1, 0)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.78, -0.02, cz + 0.03), (rx + 0.25, -0.20, cz + (0.46 if is_kingler else 0.34))),
        ("Arm.R", "Body", (-rx * 0.78, -0.02, cz + 0.03), (-rx - 0.25, -0.20, cz + 0.34)),
        ("Leg.L", "Root", (rx * 0.80, 0.0, cz - 0.06), (rx + 0.26, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.80, 0.0, cz - 0.06), (-rx - 0.26, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 8. #102 Exeggcute (6-egg cluster with x6 Joe faces!) & #103 Exeggutor (palm + x3 heads)
# --------------------------------------------------------------------------------------
def build_exeggcute_overhaul(spec: dict):
    # 6 distinct overlapping eggs grounded at z=0: front-center, left, right, back-left, back-right, center-top cracked
    egg_r = (0.145, 0.135, 0.175)
    c0 = (0.0, -0.17, 0.175)
    extras = [
        ("arm_l", (0.235, -0.11, 0.175), egg_r, (0.82, 0.82), None, 0.016),
        ("arm_r", (-0.235, -0.11, 0.175), egg_r, (0.82, 0.82), None, 0.016),
        ("body", (0.200, 0.02, 0.325), egg_r, (0.82, 0.82), None, 0.016),
        ("body", (-0.200, 0.02, 0.325), egg_r, (0.82, 0.82), None, 0.016),
        ("body", (0.0, -0.01, 0.445), (0.150, 0.140, 0.175), (0.82, 0.82), None, 0.016),
    ]
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"yolk": "#facc15"},
        face_mode="flush",
        flush_c=c0,
        flush_r=egg_r,
        flush_scale=(0.84, 0.84),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
        extra_flush_heads=extras,
    )
    with L.mat_slot(body, "matte"):
        body.tag = "body"
        body.sphere(c0, egg_r[0], egg_r[1], egg_r[2], "main", segs=12, rings=8)
        for idx, (tag, ec, er, _, _, _) in enumerate(extras):
            body.tag = tag
            body.sphere(ec, er[0], er[1], er[2], "main", segs=12, rings=8)
            if idx == 4:
                # Cracked top shell + yellow yolk dome on the top-center egg
                body.sphere((ec[0], ec[1], ec[2] + er[2] * 0.62), er[0] * 0.72, er[1] * 0.72, er[2] * 0.42, "yolk", segs=10, rings=5)
                for ang in range(6):
                    a = 2.0 * math.pi * ang / 6.0
                    body.cone((ec[0] + math.cos(a) * 0.09, ec[1] + math.sin(a) * 0.09, ec[2] + 0.08), (ec[0] + math.cos(a) * 0.12, ec[1] + math.sin(a) * 0.12, ec[2] + 0.15), 0.032, "hi", segs=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, 0.0, 0.36)),
        ("Head", "Body", (0.0, 0.05, 0.28), (0.0, 0.05, 0.48)),
        ("Tail", "Body", (0.0, 0.12, 0.20), (0.0, 0.26, 0.20)),
        ("Arm.L", "Body", (0.14, -0.06, 0.18), (0.24, -0.11, 0.22)),
        ("Arm.R", "Body", (-0.14, -0.06, 0.18), (-0.24, -0.11, 0.22)),
        ("Leg.L", "Root", (0.14, 0.08, 0.18), (0.16, 0.08, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.08, 0.18), (-0.16, 0.08, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c0)


def build_exeggutor_overhaul(spec: dict):
    # Thick tapered segmented palm trunk + 3 big coconut Joe heads + lush arching fronds
    c_mid = (0.0, -0.18, 0.96)
    c_l = (0.21, -0.10, 0.92)
    c_r = (-0.21, -0.10, 0.92)
    r_head = (0.165, 0.155, 0.170)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"bark": "#b89358", "leaf_dk": "#1f5f24"},
        face_mode="flush",
        flush_c=c_mid,
        flush_r=r_head,
        flush_scale=(0.84, 0.84),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.018,
        extra_flush_heads=[
            ("arm_l", c_l, r_head, (0.84, 0.84), None, 0.018),
            ("arm_r", c_r, r_head, (0.84, 0.84), None, 0.018),
        ],
    )
    # Thick segmented palm trunk from z=0.14 to z=1.12
    body.tag = "body"
    trunk_sec = core.Sec(
        [
            (0.14, 0.02, 0.28, 0.26, 0.28),
            (0.32, 0.01, 0.30, 0.28, 0.30),
            (0.52, 0.00, 0.26, 0.25, 0.26),
            (0.72, -0.01, 0.23, 0.22, 0.23),
            (0.92, -0.02, 0.20, 0.19, 0.20),
            (1.12, -0.02, 0.16, 0.15, 0.16),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([trunk_sec.ring(z, 14) for z in trunk_sec.z], lambda k, _i: "bark" if k % 2 == 1 else "main", cap_start="bark", cap_end="main")

    # 3 big coconut heads nestled cleanly at top collar
    for tag, hc in (("head", c_mid), ("arm_l", c_l), ("arm_r", c_r)):
        body.tag = tag
        body.sphere(hc, r_head[0], r_head[1], r_head[2], "hi", segs=12, rings=8)

    # Lush crown of 8 arching layered palm fronds
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for i in range(8):
            ang = 2.0 * math.pi * i / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            p0 = (ca * 0.06, sa * 0.06 - 0.02, 1.08)
            p1 = (ca * 0.38, sa * 0.38 - 0.02, 1.32 + (0.06 if i % 2 == 0 else 0.0))
            p2 = (ca * 0.68, sa * 0.68 - 0.02, 1.12 + (0.08 if i % 2 == 0 else 0.0))
            L.curved_blade(body, p0, p1, p2, 0.125, 0.155, 0.024, "leaf", "leaf_dk", up_hint=Vector((0, 0, 1)))

    # Sturdy palm-root legs + 3 toes grounded at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb([((0.18 * side, 0.02, 0.28), 0.135, 0.135), ((0.20 * side, 0.00, 0.05), 0.115, 0.110)], "main", segs=8, cap_start="main", cap_end="bark")
        for ta in (-0.38, 0.0, 0.38):
            tip = (0.20 * side + math.sin(ta) * 0.14, -math.cos(ta) * 0.16, 0.020)
            body.limb([((0.20 * side, -0.04, 0.04), 0.052, 0.048), (tip, 0.024, 0.020)], "bark", segs=6, cap_start="bark", cap_end="hi")

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.01, 0.88)),
        ("Head", "Body", (0.0, -0.02, 0.88), (0.0, -0.06, 1.24)),
        ("Tail", "Body", (0.0, 0.18, 0.42), (0.0, 0.34, 0.42)),
        ("Arm.L", "Body", (0.14, -0.05, 0.88), c_l),
        ("Arm.R", "Body", (-0.14, -0.05, 0.88), c_r),
        ("Leg.L", "Root", (0.18, 0.02, 0.26), (0.20, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.02, 0.26), (-0.20, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=c_mid)


# --------------------------------------------------------------------------------------
# 9. #104 Cubone & #105 Marowak (oversized bleached bone skull helmet + bone club)
# --------------------------------------------------------------------------------------
def build_cubone_family_overhaul(spec: dict):
    is_maro = spec["id"] == "marowakjoe"
    head_c = (0.0, -0.06, 0.87 if is_maro else 0.71)
    head_r = (0.178, 0.172, 0.158) if is_maro else (0.194, 0.184, 0.170)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#b87a46" if is_maro else "#c98e54",
            "dark": "#7f4f28" if is_maro else "#8e5f34",
            "skull": "#f4efe2",
            "skull_sh": "#d2c7b0",
            "belly": "#efe0b4",
            "claw": "#fbf8ef",
            "crack": "#6a5f50",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="skull",
        sculpt_rim="skull",
        sculpt_scale=(0.76, 0.74),
    )
    # Sculpted Gen-1 bone dinosaur skull helmet: angular brow overhang, snug zygomatic cheek plates,
    # distinct dino muzzle + nostrils below Joe's chin, forehead skull crack & bold swept rear horns!
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        skull_sec = core.Sec(
            [
                (head_c[2] - 0.06, head_c[1] + 0.05, head_r[0] * 1.06, head_r[1] * 0.72, head_r[1] * 1.18),
                (head_c[2] + 0.06, head_c[1] + 0.03, head_r[0] * 1.18, head_r[1] * 0.92, head_r[1] * 1.24),
                (head_c[2] + 0.16, head_c[1] + 0.04, head_r[0] * 1.08, head_r[1] * 0.96, head_r[1] * 1.14),
                (head_c[2] + 0.24, head_c[1] + 0.06, head_r[0] * 0.66, head_r[1] * 0.64, head_r[1] * 0.78),
            ],
            pf=0.88,
            pb=1.0,
        )
        body.loft([skull_sec.ring(z, 14) for z in skull_sec.z], lambda k, _i: "skull_sh" if k == 0 else "skull", cap_start="skull_sh", cap_end="skull")
        for side in (1, -1):
            # Sharp overhanging angular skull brow arch cleanly above Joe's face
            L.catmull_tube(
                body,
                [
                    (0.02 * side, head_c[1] - head_r[1] * 0.84, head_c[2] + head_r[2] * 0.70),
                    (0.11 * side, head_c[1] - head_r[1] * 0.78, head_c[2] + head_r[2] * 0.84),
                    (0.19 * side, head_c[1] - 0.01, head_c[2] + head_r[2] * 0.72),
                ],
                [(0.038, 0.028), (0.048, 0.034), (0.044, 0.034)],
                segs=6,
                samples=1,
                pal_fn="skull",
                cap_start="skull",
                cap_end="skull",
            )
            # Tighter sculpted zygomatic skull cheek-guard hugging lower head sides (cleaner silhouette!)
            L.curved_blade(
                body,
                (head_r[0] * 0.84 * side, head_c[1] + 0.02, head_c[2] - 0.01),
                (head_r[0] * 1.14 * side, head_c[1] - 0.04, head_c[2] - 0.05),
                (head_r[0] * 1.18 * side, head_c[1] + 0.05, head_c[2] - 0.11),
                0.072,
                0.088,
                0.036,
                "skull",
                "skull_sh",
                up_hint=Vector((0, 0, 1)),
            )
            # Bold backward-and-upward swept skull horns (stout iconic Cubone horns vs dramatic curved Marowak horns!)
            if is_maro:
                L.catmull_tube(
                    body,
                    [
                        (0.095 * side, head_c[1] + 0.07, head_c[2] + head_r[2] * 0.80),
                        (0.195 * side, head_c[1] + 0.22, head_c[2] + head_r[2] + 0.16),
                        (0.305 * side, head_c[1] + 0.36, head_c[2] + head_r[2] + 0.29),
                    ],
                    [(0.070, 0.064), (0.044, 0.040), (0.008, 0.008)],
                    segs=7,
                    samples=2,
                    pal_fn=lambda k, _i: "skull" if k <= 2 else "skull_sh",
                    cap_start="skull",
                    cap_end="skull_sh",
                )
                body.cone(
                    (0.13 * side, head_c[1] + 0.10, head_c[2] + 0.04),
                    (0.24 * side, head_c[1] + 0.25, head_c[2] + 0.08),
                    (0.048, 0.008),
                    "skull_sh",
                    segs=6,
                )
            else:
                L.catmull_tube(
                    body,
                    [
                        (0.095 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.80),
                        (0.165 * side, head_c[1] + 0.17, head_c[2] + head_r[2] + 0.11),
                        (0.215 * side, head_c[1] + 0.25, head_c[2] + head_r[2] + 0.20),
                    ],
                    [(0.066, 0.060), (0.040, 0.036), (0.008, 0.008)],
                    segs=6,
                    samples=1,
                    pal_fn="skull",
                    cap_start="skull",
                    cap_end="skull_sh",
                )

        # Prominent angular dinosaur skull snout muzzle + nostril notches cleanly below Joe's chin (zero face clip!)
        snout_len = 0.132 if is_maro else 0.112
        body.sphere(
            (0.0, head_c[1] - head_r[1] * 0.74, head_c[2] - head_r[2] * 0.80),
            0.122 if is_maro else 0.132,
            snout_len,
            0.054,
            "skull",
            segs=10,
            rings=5,
        )
        for side in (1, -1):
            body.sphere(
                (0.046 * side, head_c[1] - head_r[1] * 0.74 - snout_len * 0.78, head_c[2] - head_r[2] * 0.74),
                0.017,
                0.013,
                0.013,
                "crack",
                segs=6,
                rings=4,
            )
        if is_maro:
            body.cone(
                (0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.92),
                (0.0, head_c[1] + 0.18, head_c[2] + head_r[2] + 0.16),
                (0.048, 0.008),
                "skull",
                segs=5,
            )
        else:
            # Signature Cubone forehead crack line cleanly above Joe's brow
            L.catmull_tube(
                body,
                [
                    (0.0, head_c[1] - head_r[1] * 0.56, head_c[2] + head_r[2] * 0.98),
                    (0.012, head_c[1] - head_r[1] * 0.32, head_c[2] + head_r[2] * 1.12),
                    (-0.008, head_c[1] - head_r[1] * 0.08, head_c[2] + head_r[2] * 1.18),
                ],
                [(0.014, 0.010), (0.014, 0.010), (0.010, 0.008)],
                segs=5,
                samples=1,
                pal_fn="crack",
                cap_start="crack",
                cap_end="crack",
            )

    # Smoothly contoured pear-shaped baby dino torso (Cubone) vs athletic lizard-warrior torso (Marowak)
    # Contoured symmetric oval cream belly (NO square boxy apron!)
    body.tag = "body"
    hip_z = 0.27 if is_maro else 0.21
    top_z = 0.71 if is_maro else 0.55
    r_b = 0.242 if is_maro else 0.244
    b_sec = core.Sec(
        [
            (hip_z - 0.05, 0.03, r_b * 0.86, r_b * 0.78, r_b * 0.86),
            (hip_z + 0.08, 0.00, r_b * (1.14 if is_maro else 1.20), r_b * 1.08, r_b * 1.12),
            (hip_z + 0.20, -0.02, r_b * (1.00 if is_maro else 1.06), r_b * 0.92, r_b * 0.96),
            (top_z - 0.12, -0.03, r_b * (0.94 if is_maro else 0.86), r_b * 0.82, r_b * 0.86),
            (top_z - 0.04, -0.045, r_b * (0.80 if is_maro else 0.72), r_b * 0.68, r_b * 0.74),
            (top_z, -0.055, r_b * 0.54, r_b * 0.50, r_b * 0.54),
        ],
        pf=0.92,
        pb=1.0,
    )
    segs = 20
    wide_bell = core.ring_front_set(segs, 3)   # 6 quads on widest belly center
    narrow_bell = core.ring_front_set(segs, 2) # 4 quads tapering at chest & lower belly

    def cub_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_bell:
            return "belly"
        if k in (0, 3) and i in narrow_bell:
            return "belly"
        return "main"

    body.loft([b_sec.ring(z, segs) for z in b_sec.z], cub_pal, cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.112, 0.106, head_c, (1, 1, 1), "main", pal_front="main", head_r=head_r)
    for dz_b in ((0.25, 0.35, 0.45) if not is_maro else (0.30, 0.41, 0.52, 0.62)):
        y_base = 0.09 if dz_b > 0.55 else 0.14
        body.cone(
            (0.0, y_base, dz_b),
            (0.0, 0.28 + (0.02 if is_maro else 0.0), dz_b + 0.025),
            (0.044, 0.008),
            "dark",
            segs=5,
        )

    # Thick sweeping tapered lizard tail curving powerfully behind
    body.tag = "tail"
    tail_len = 0.72 if is_maro else 0.58
    L.catmull_tube(
        body,
        [
            (0.0, 0.14, hip_z + 0.05),
            (0.0, 0.36, hip_z + 0.01),
            (0.0, 0.54, hip_z + 0.09),
            (0.0, tail_len, hip_z + 0.24),
        ],
        [(0.128, 0.120), (0.088, 0.084), (0.052, 0.050), (0.014, 0.014)],
        segs=10,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    # Dynamic warrior pose arms + bold raised chunky twin-condyle bone club!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.80 * side, -0.02, top_z - 0.09))
        if side == -1:
            el = Vector(((r_b + 0.12) * side, -0.08, top_z - 0.12))
            hd = Vector(((r_b + 0.15) * side, -0.22, top_z - (0.02 if is_maro else 0.08)))
        else:
            el = Vector(((r_b + 0.10) * side, -0.09, top_z - 0.16))
            hd = Vector(((r_b + 0.13) * side, -0.22, top_z - 0.16))
        body.sphere(sh, 0.082, 0.078, 0.076, "main", segs=8, rings=5)
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.074, 0.070), (0.060, 0.058), (0.054, 0.052)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        for c_off in (-0.024, 0.0, 0.024):
            cb = hd + Vector((c_off, -0.025, -0.01))
            ct = cb + Vector((0.014 * side, -0.054, -0.016))
            body.cone(cb, ct, (0.016, 0.004), "claw", segs=5)
        if side == -1:
            # Larger sculptural twin-knuckle bone club held boldly upright/angled in warrior grip!
            club_len = 0.50 if is_maro else 0.38
            c_bot = hd + Vector((0.03, 0.05, -0.10))
            c_mid = hd + Vector((-0.04, -0.05, club_len * 0.42))
            c_top = hd + Vector((-0.11, -0.14, club_len))
            L.catmull_tube(
                body,
                [c_bot, c_mid, c_top],
                [(0.044, 0.042), (0.032, 0.030), (0.048, 0.046)],
                segs=8,
                samples=2,
                pal_fn="skull",
                cap_start="skull",
                cap_end="skull",
            )
            for end_pt, rad, sep in ((c_bot, 0.050, 0.028), (c_top, 0.064 if is_maro else 0.054, 0.034)):
                body.sphere((end_pt.x - sep, end_pt.y, end_pt.z), rad, rad * 0.92, rad, "skull", segs=8, rings=5)
                body.sphere((end_pt.x + sep, end_pt.y, end_pt.z), rad, rad * 0.92, rad, "skull", segs=8, rings=5)

    # Sturdy muscular crouched dino thighs & big 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        L.biped_leg(
            body,
            side,
            tag,
            0.165 if is_maro else 0.155,
            hip_z + 0.04,
            0.106 if is_maro else 0.098,
            0.072,
            "main",
            pal_foot="main",
            pal_claw="claw",
            claw_count=3,
            foot_size=(0.132, 0.195, 0.066),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z + 0.08)),
        ("Body", "Root", (0.0, 0.0, hip_z + 0.08), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), head_c),
        ("Tail", "Body", (0.0, 0.14, hip_z + 0.05), (0.0, tail_len * 0.9, hip_z + 0.22)),
        ("Arm.L", "Body", (r_b * 0.80, -0.02, top_z - 0.09), (r_b + 0.13, -0.22, top_z - 0.16)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.02, top_z - 0.09), (-r_b - 0.15, -0.22, top_z - (0.02 if is_maro else 0.08))),
        ("Leg.L", "Root", (0.16, 0.0, hip_z + 0.02), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, hip_z + 0.02), (-0.16, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 10. #106 Hitmonlee (coiled spring-segment limbs + kick stance) & #107 Hitmonchan (pleated tunic + gloves)
# --------------------------------------------------------------------------------------
def build_hitmonlee_overhaul(spec: dict):
    head_c = (0.0, -0.05, 0.79)
    head_r = (0.172, 0.162, 0.192)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#a78c73",
            "dark": "#755d49",
            "hood": "#5b4636",
            "coil": "#cbbba5",
            "coil_dk": "#87725e",
            "claw": "#f3ede0",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=head_r,
        flush_scale=(0.80, 0.80),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    # Tall sleek almond-teardrop Gen-1 Hitmonlee fighter torso in warm taupe-brown!
    body.tag = "body"
    lee_sec = core.Sec(
        [
            (0.36, 0.03, 0.145, 0.138, 0.148),
            (0.51, 0.01, 0.214, 0.196, 0.205),
            (0.67, -0.01, 0.222, 0.198, 0.208),
            (0.81, -0.03, 0.190, 0.174, 0.184),
            (0.95, -0.04, 0.125, 0.118, 0.126),
            (1.04, -0.03, 0.048, 0.048, 0.048),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft([lee_sec.ring(z, 18) for z in lee_sec.z], lambda k, _i: "main", cap_start="main", cap_end="main")
    # Crisp dark-taupe sculpted almond brow-hood & fierce V-brow crest framing Joe's face cleanly
    for side in (1, -1):
        L.catmull_tube(
            body,
            [
                (0.015 * side, -0.192, 0.895),
                (0.115 * side, -0.170, 0.935),
                (0.182 * side, -0.085, 0.885),
                (0.192 * side, -0.065, 0.745),
            ],
            [(0.030, 0.024), (0.040, 0.030), (0.036, 0.028), (0.026, 0.020)],
            segs=6,
            samples=1,
            pal_fn="hood",
            cap_start="hood",
            cap_end="main",
        )
        # Sculpted upper shoulder deltoid & hip sockets blending cleanly into coiled spring limbs
        body.sphere((0.180 * side, -0.01, 0.69), 0.082, 0.076, 0.074, "main", segs=8, rings=5)
        body.sphere((0.122 * side, 0.01, 0.43), 0.084, 0.080, 0.078, "main", segs=8, rings=5)

    # Authentic taupe-grey coiled spring martial-arts arms + 3-clawed guard hands!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        pts = [
            Vector((0.185 * side, -0.01, 0.69)),
            Vector((0.35 * side, -0.10, 0.65)),
            Vector((0.43 * side, -0.25, 0.76)),
        ]
        L.spring_coil_limb(body, pts, 0.046, 0.070, 8, "coil_dk", "coil")
        wr = pts[-1]
        body.sphere(wr, 0.064, 0.066, 0.058, "main", segs=8, rings=5)
        for f_off in (-0.028, 0.0, 0.028):
            fb = wr + Vector((f_off, -0.04, 0.01))
            ft = fb + Vector((f_off * 0.4, -0.076, 0.038))
            body.cone(fb, ft, (0.020, 0.005), "claw", segs=5)

    # Planted left spring-leg with sleek 3-toed fighter foot
    body.tag = "leg_l"
    l_pts = [Vector((0.125, 0.01, 0.43)), Vector((0.155, -0.02, 0.23)), Vector((0.155, -0.01, 0.055))]
    L.spring_coil_limb(body, l_pts, 0.052, 0.080, 9, "coil_dk", "coil")
    body.sphere((0.155, -0.058, 0.042), 0.082, 0.124, 0.042, "main", segs=10, rings=5)
    for c_x in (-0.046, 0.0, 0.046):
        body.cone((0.155 + c_x, -0.152, 0.034), (0.155 + c_x * 1.18, -0.238, 0.018), (0.022, 0.005), "claw", segs=5)

    # Extended dynamic high-kick right spring-leg with sleek 3-clawed fighter foot!
    body.tag = "leg_r"
    r_pts = [Vector((-0.125, 0.01, 0.43)), Vector((-0.26, -0.15, 0.39)), Vector((-0.39, -0.34, 0.54))]
    L.spring_coil_limb(body, r_pts, 0.052, 0.080, 10, "coil_dk", "coil")
    rf = r_pts[-1]
    body.sphere(rf, 0.084, 0.114, 0.048, "main", segs=10, rings=5)
    for c_x in (-0.044, 0.0, 0.044):
        body.cone(
            (rf.x + c_x, rf.y - 0.080, rf.z + 0.008),
            (rf.x + c_x * 1.15 - 0.04, rf.y - 0.170, rf.z + 0.045),
            (0.022, 0.005),
            "claw",
            segs=5,
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.75)),
        ("Head", "Body", (0.0, -0.02, 0.75), (0.0, -0.04, 1.00)),
        ("Tail", "Body", (0.0, 0.18, 0.52), (0.0, 0.34, 0.52)),
        ("Arm.L", "Body", (0.185, -0.01, 0.69), (0.43, -0.25, 0.76)),
        ("Arm.R", "Body", (-0.185, -0.01, 0.69), (-0.43, -0.25, 0.76)),
        ("Leg.L", "Root", (0.125, 0.01, 0.43), (0.155, -0.01, 0.04)),
        ("Leg.R", "Root", (-0.125, 0.01, 0.43), (-0.39, -0.34, 0.54)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_hitmonchan_overhaul(spec: dict):
    head_c = (0.0, -0.05, 0.88)
    head_r = (0.155, 0.145, 0.145)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"tunic": "#c4b5dc", "tunic_dk": "#9b88bc", "glove": "#dc2626"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
    )
    # 5 jagged crown spikes on Hitmonchan's head
    body.tag = "head"
    for ang_deg, h in ((-42, 0.11), (-20, 0.14), (0, 0.16), (20, 0.14), (42, 0.11)):
        a = math.radians(ang_deg)
        body.cone((math.sin(a) * 0.08, head_c[1], head_c[2] + head_r[2] * 0.72), (math.sin(a) * 0.14, head_c[1] + 0.02, head_c[2] + head_r[2] + h), 0.044, "main", segs=5)

    # Boxer torso + pleated lilac tunic skirt + belt
    body.tag = "body"
    # Upper torso
    t_sec = core.Sec([(0.44, 0.0, 0.14, 0.12, 0.13), (0.60, -0.01, 0.19, 0.14, 0.16), (0.72, -0.03, 0.12, 0.10, 0.11)], pf=0.92, pb=1.0)
    body.loft([t_sec.ring(z, 12) for z in t_sec.z], lambda _k, _i: "tunic", cap_start="tunic", cap_end="tunic")
    L.neck_bridge(body, (0.0, -0.04, 0.71), 0.095, 0.09, head_c, (1, 1, 1), "main", pal_front="main", head_r=head_r)
    # Pleated flared skirt from z=0.46 down to z=0.26
    sk_rings = []
    for z, rad in ((0.46, 0.145), (0.36, 0.215), (0.26, 0.265)):
        ring = []
        for i in range(16):
            th = 2.0 * math.pi * i / 16.0
            pleat = 1.0 + (0.09 if i % 2 == 0 else -0.05)
            ring.append(Vector((math.cos(th) * rad * pleat, math.sin(th) * rad * 0.85 * pleat, z)))
        sk_rings.append(ring)
    body.loft(sk_rings, lambda _k, _i: "tunic", cap_start="tunic", cap_end="tunic_dk")
    # Shoulder pads
    for side in (1, -1):
        body.sphere((0.18 * side, -0.01, 0.64), 0.085, 0.078, 0.055, "tunic", segs=8, rings=5)

    # Arms + BIG RED BOXING GLOVES in guard stance
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (0.19 * side, -0.02, 0.62)
        el = (0.26 * side, -0.10, 0.48)
        wr = (0.18 * side, -0.26, 0.62)
        L.catmull_tube(body, [sh, el, wr], [(0.048, 0.048), (0.044, 0.044), (0.046, 0.046)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        with L.mat_slot(body, "gloss"):
            body.sphere((wr[0], wr[1] - 0.04, wr[2] + 0.02), 0.098, 0.110, 0.098, "glove", segs=10, rings=6)

    # Slender legs + red boxing shoes grounded at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        L.biped_leg(body, side, tag, 0.11, 0.34, 0.058, 0.042, "main", pal_foot="glove", foot_size=(0.09, 0.14, 0.048))

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.04, 0.70), head_c),
        ("Tail", "Body", (0.0, 0.14, 0.42), (0.0, 0.30, 0.42)),
        ("Arm.L", "Body", (0.19, -0.02, 0.62), (0.18, -0.28, 0.64)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.62), (-0.18, -0.28, 0.64)),
        ("Leg.L", "Root", (0.11, 0.0, 0.34), (0.11, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.34), (-0.11, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 11. #109 Koffing & #110 Weezing (twin spheres x2 Joe faces + 2 matte smoke puffs)
# --------------------------------------------------------------------------------------
def build_koffing_family_overhaul(spec: dict):
    is_weez = spec["id"] == "weezingjoe"
    c_main = (-0.17, -0.01, 0.58) if is_weez else (0.0, 0.0, 0.52)
    r_main = 0.275 if is_weez else 0.27
    c_sub = (0.31, 0.02, 0.43)
    r_sub = 0.200
    extras = [("body", c_sub, (r_sub * 0.99, r_sub * 0.99, r_sub * 0.99), (0.78, 0.78), None, 0.014)] if is_weez else None
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gas_main": "#8f70b8",
            "gas_dk": "#5c4282",
            "crater_rim": "#a78ad0",
            "crater_in": "#2f2146",
            "smoke": "#dcd69a",
            "smoke_lt": "#ece8be",
            "skull": "#f2eed6",
        },
        face_mode="flush",
        flush_c=c_main,
        flush_r=(r_main * 0.99, r_main * 0.99, r_main * 0.99),
        flush_scale=(0.76, 0.76),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.014,
        extra_flush_heads=extras,
    )

    def _gas_vent(ctr: tuple[float, float, float], radius: float, dir_v: tuple[float, float, float], vent_r: float, vent_h: float):
        """Beveled volcanic gas crater nozzle rooted inside the sphere with recessed dark inner vent."""
        d = Vector(dir_v).normalized()
        u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
        c_v = Vector(ctr)
        p0 = c_v + d * (radius * 0.80)
        p1 = c_v + d * (radius + vent_h * 0.52)
        p2 = c_v + d * (radius + vent_h)
        p3 = c_v + d * (radius + vent_h * 0.62)
        rings = [
            core.axis_ring(p0, u, v, vent_r * 1.24, vent_r * 1.24, 8),
            core.axis_ring(p1, u, v, vent_r * 1.12, vent_r * 1.12, 8),
            core.axis_ring(p2, u, v, vent_r * 0.96, vent_r * 0.96, 8),
            core.axis_ring(p2 - d * 0.004, u, v, vent_r * 0.62, vent_r * 0.62, 8),
            core.axis_ring(p3, u, v, vent_r * 0.45, vent_r * 0.45, 8),
        ]
        body.loft(
            rings,
            lambda k, _i: "crater_in" if k >= 3 else ("crater_rim" if k == 2 else "gas_dk"),
            closed=True,
            cap_start="gas_dk",
            cap_end="crater_in",
        )

    with L.mat_slot(body, "matte"):
        body.tag = "body"
        # Primary crisp 16-seg x 10-ring faceted violet gas-mine sphere
        body.sphere(c_main, r_main, r_main, r_main, "gas_main", segs=16, rings=10)
        # Sculpted volcanic gas vents across primary sphere (clear of Joe's face window!)
        for dx, dy, dz, vr, vh in (
            (0.0, 0.15, 0.98, 0.068, 0.058),
            (-0.78, 0.12, 0.62, 0.064, 0.056),
            (-0.92, -0.05, -0.38, 0.058, 0.050),
            (0.10, 0.96, 0.25, 0.066, 0.054),
            (-0.42, 0.82, -0.40, 0.060, 0.052),
            (0.05, -0.20, -0.96, 0.056, 0.048),
        ):
            _gas_vent(c_main, r_main, (dx, dy, dz), vr, vh)

        # Crisp pale-cream skull-and-crossbones emblem cleanly seated below primary Joe's chin
        sk_c = (c_main[0], c_main[1] - r_main * 0.80, c_main[2] - r_main * 0.56)
        body.sphere(sk_c, 0.048, 0.032, 0.040, "skull", segs=8, rings=5)
        for s in (1, -1):
            body.limb(
                [
                    ((sk_c[0] - 0.058 * s, c_main[1] - r_main * 0.72, sk_c[2] - 0.048), 0.018, 0.018),
                    ((sk_c[0] + 0.058 * s, c_main[1] - r_main * 0.72, sk_c[2] - 0.012), 0.018, 0.018),
                ],
                "skull",
                segs=5,
            )

        if is_weez:
            # Thick connecting pipe bridge joining primary & secondary gas spheres (matching purple skin!)
            L.catmull_tube(
                body,
                [Vector(c_main), Vector((0.05, 0.01, 0.52)), Vector(c_sub)],
                [(0.115, 0.115), (0.098, 0.098), (0.104, 0.104)],
                segs=10,
                samples=2,
                pal_fn="gas_main",
                cap_start="gas_main",
                cap_end="gas_main",
            )
            # Secondary crisp 14-seg x 9-ring faceted gas-mine sphere + 2nd Joe face
            body.sphere(c_sub, r_sub, r_sub, r_sub, "gas_main", segs=14, rings=9)
            for dx, dy, dz, vr, vh in (
                (0.35, 0.10, 0.93, 0.054, 0.048),
                (0.92, 0.18, 0.34, 0.052, 0.046),
                (0.75, 0.25, -0.60, 0.050, 0.044),
                (0.15, 0.96, -0.20, 0.052, 0.045),
            ):
                _gas_vent(c_sub, r_sub, (dx, dy, dz), vr, vh)
            # Smaller crossed-bone mark below secondary Joe's chin
            sk2 = (c_sub[0], c_sub[1] - r_sub * 0.78, c_sub[2] - r_sub * 0.56)
            for s in (1, -1):
                body.limb(
                    [
                        ((sk2[0] - 0.042 * s, c_sub[1] - r_sub * 0.72, sk2[2] - 0.025), 0.014, 0.014),
                        ((sk2[0] + 0.042 * s, c_sub[1] - r_sub * 0.72, sk2[2] + 0.015), 0.014, 0.014),
                    ],
                    "skull",
                    segs=5,
                )

            # Iconic 3rd smaller budding tumor sphere nestled below/behind the bridge!
            c_bud = (0.04, 0.24, 0.26)
            r_bud = 0.108
            body.limb([(c_main, 0.068, 0.068), (c_bud, 0.058, 0.058)], "gas_main", segs=8)
            body.limb([(c_sub, 0.060, 0.060), (c_bud, 0.052, 0.052)], "gas_main", segs=8)
            body.sphere(c_bud, r_bud, r_bud, r_bud, "gas_main", segs=10, rings=7)
            _gas_vent(c_bud, r_bud, (0.0, 0.75, -0.65), 0.036, 0.032)

        # Canonical sulfurous matte toxic smog clouds floating cleanly DETACHED from the vents (2 billowing clouds!)
        body.tag = "body"
        if is_weez:
            # Each cloud is a lush 4-lobe intersecting cumulus smog puff separated by ~0.11m clear air gap from the vents
            weez_clouds = (
                # Upper-left floating smog cloud drifting off primary sphere's top-left vent (-0.43, 0.03, 0.78)
                (
                    ((-0.56, 0.06, 0.94), 0.084, "smoke"),
                    ((-0.49, 0.08, 1.00), 0.064, "smoke_lt"),
                    ((-0.63, 0.05, 0.98), 0.058, "smoke_lt"),
                    ((-0.51, 0.04, 0.89), 0.044, "smoke"),
                ),
                # Upper-right floating smog cloud drifting off secondary sphere's top-right vent (0.40, 0.04, 0.66)
                (
                    ((0.55, 0.06, 0.82), 0.078, "smoke"),
                    ((0.49, 0.08, 0.88), 0.060, "smoke_lt"),
                    ((0.61, 0.05, 0.86), 0.054, "smoke_lt"),
                    ((0.51, 0.04, 0.77), 0.040, "smoke"),
                ),
            )
            for cloud in weez_clouds:
                for pt, rad, pcol in cloud:
                    body.sphere(pt, rad, rad * 0.86, rad * 0.90, pcol, segs=8, rings=5)
        else:
            for p_a, r_a, p_b, r_b in (
                ((0.38, 0.08, 0.72), 0.092, (0.44, 0.10, 0.77), 0.068),
                ((-0.38, 0.08, 0.34), 0.092, (-0.44, 0.10, 0.39), 0.068),
            ):
                body.sphere(p_a, r_a, r_a * 0.86, r_a * 0.92, "smoke", segs=8, rings=6)
                body.sphere(p_b, r_b, r_b * 0.90, r_b * 0.94, "smoke_lt", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), c_main),
        ("Head", "Body", c_main, (c_main[0], c_main[1] - 0.04, c_main[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.46), (0.0, 0.34, 0.46)),
        ("Arm.L", "Body", (0.14, 0.0, 0.46), c_sub if is_weez else (0.38, 0.08, 0.72)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.46), (-0.38, 0.08, 0.34)),
        ("Leg.L", "Root", (0.14, 0.0, 0.24), (0.14, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.24), (-0.14, 0.0, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c_main)


# --------------------------------------------------------------------------------------
# 12. #111 Rhyhorn (interlocking faceted rock armor plates + spiral drill horn)
# --------------------------------------------------------------------------------------
def _bevel_armor_slab(
    part: core.Part,
    center: tuple[float, float, float],
    rx: float,
    ry: float,
    rz: float,
    pal_top: str,
    pal_side: str,
    tilt_x_deg: float = 0.0,
    tilt_y_deg: float = 0.0,
    n_sides: int = 6,
):
    """Chiseled flat-shaded hexagonal/polygonal granite armor plate with crisp beveled rim."""
    cx, cy, cz = center
    ax, ay = math.radians(tilt_x_deg), math.radians(tilt_y_deg)
    cax, sax = math.cos(ax), math.sin(ax)
    cay, say = math.cos(ay), math.sin(ay)

    def xform(lx: float, ly: float, lz: float) -> Vector:
        # Rotate around X then Y
        y1 = ly * cax - lz * sax
        z1 = ly * sax + lz * cax
        x2 = lx * cay + z1 * say
        z2 = -lx * say + z1 * cay
        return Vector((cx + x2, cy + y1, cz + z2))

    rings = []
    for z_frac, s_frac in ((-0.75, 0.88), (-0.10, 1.04), (0.52, 0.84), (0.95, 0.48)):
        ring = []
        for i in range(n_sides):
            ang = 2.0 * math.pi * (i + 0.5) / n_sides
            ring.append(xform(math.cos(ang) * rx * s_frac, math.sin(ang) * ry * s_frac, rz * z_frac))
        rings.append(ring)
    part.loft(rings, lambda k, _i: pal_top if k >= 1 else pal_side, cap_start=pal_side, cap_end=pal_top)


def build_rhyhorn_overhaul(spec: dict):
    """Iconic armored stone rhinoceros matching Gen-1 Rhyhorn: bold overlapping chiseled
    faceted granite armor slabs across back/shoulders/flanks, flared angular cheek guards,
    pointed diamond ears, prominent curved conical drill horn, and wide-set pillar rock legs.
    """
    head_c = (0.0, -0.44, 0.44)
    head_r = (0.245, 0.215, 0.200)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#7f8c9b",
            "plate_dk": "#4b5563",
            "plate_lt": "#a9b5c4",
            "horn": "#e4e0d6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="plate_dk",
        sculpt_scale=(0.74, 0.70),
    )
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Bold angled armored brow helmet visor + chiseled jaw/cheek shields framing Joe's face
        _bevel_armor_slab(body, (0.0, head_c[1] + 0.04, head_c[2] + 0.165), 0.25, 0.20, 0.088, "plate_lt", "plate_dk", tilt_x_deg=-18, n_sides=6)
        _bevel_armor_slab(body, (0.0, head_c[1] + 0.16, head_c[2] + 0.145), 0.27, 0.17, 0.095, "main", "plate_dk", tilt_x_deg=-10, n_sides=6)
        for side in (1, -1):
            # Flared angular cheek-jaw plates
            _bevel_armor_slab(
                body,
                (0.225 * side, head_c[1] + 0.03, head_c[2] - 0.03),
                0.105,
                0.185,
                0.135,
                "plate_lt",
                "plate_dk",
                tilt_y_deg=26 * side,
                n_sides=6,
            )
            # Bold swept-back diamond armored ears
            L.curved_blade(
                body,
                (0.18 * side, head_c[1] + 0.07, head_c[2] + 0.12),
                (0.29 * side, head_c[1] + 0.14, head_c[2] + 0.25),
                (0.36 * side, head_c[1] + 0.20, head_c[2] + 0.35),
                0.105,
                0.118,
                0.036,
                "plate_lt",
                "plate_dk",
                up_hint=Vector((0, -1, 0.25)),
            )

        # Prominent sculpted curved granite nose drill-horn cleanly above Joe's brow
        horn_pts = [
            Vector((0.0, head_c[1] - 0.10, head_c[2] + 0.095)),
            Vector((0.0, head_c[1] - 0.22, head_c[2] + 0.185)),
            Vector((0.0, head_c[1] - 0.30, head_c[2] + 0.305)),
            Vector((0.0, head_c[1] - 0.33, head_c[2] + 0.425)),
        ]
        L.catmull_tube(
            body,
            horn_pts,
            [(0.092, 0.082), (0.070, 0.062), (0.044, 0.040), (0.012, 0.010)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "plate_lt" if k in (1, 4) else "horn",
            cap_start="horn",
            cap_end="horn",
        )
        # Rear crown dorsal horn spike
        body.cone(
            (0.0, head_c[1] + 0.04, head_c[2] + 0.19),
            (0.0, head_c[1] + 0.01, head_c[2] + 0.36),
            0.062,
            "plate_lt",
            segs=6,
        )

    # Massive stocky wide-hipped armored rhinoceros torso
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        rhy_pts = [
            Vector((0.0, -0.38, 0.41)),
            Vector((0.0, -0.10, 0.46)),
            Vector((0.0, 0.18, 0.44)),
            Vector((0.0, 0.44, 0.37)),
        ]
        L.catmull_tube(
            body,
            rhy_pts,
            [(0.33, 0.27), (0.41, 0.34), (0.39, 0.32), (0.25, 0.22)],
            segs=14,
            samples=2,
            pal_fn=lambda k, _i: "plate_dk" if k % 2 == 1 else "main",
            cap_start="main",
            cap_end="plate_dk",
        )
        # Chiseled neck-chest armor collar & heavy lower breastplate
        _bevel_armor_slab(body, (0.0, -0.35, 0.28), 0.28, 0.16, 0.13, "plate_dk", "plate_dk", tilt_x_deg=24, n_sides=6)

        # Bold overlapping chiseled angular dorsal rock carapace plates + central spine ridge!
        for py, pz, rx, ry, rz, tilt_x, p_top in (
            (-0.22, 0.69, 0.34, 0.16, 0.11, -14, "plate_lt"),
            (-0.02, 0.74, 0.38, 0.18, 0.12, -6, "main"),
            (0.18, 0.70, 0.35, 0.17, 0.11, 10, "plate_lt"),
            (0.35, 0.61, 0.26, 0.14, 0.095, 22, "main"),
        ):
            _bevel_armor_slab(body, (0.0, py, pz), rx, ry, rz, p_top, "plate_dk", tilt_x_deg=tilt_x, n_sides=6)
        # Jagged dorsal ridge peaks running cleanly down the spine plates
        for sy, sz, sh in ((-0.20, 0.76, 0.12), (-0.01, 0.81, 0.14), (0.18, 0.77, 0.12), (0.34, 0.66, 0.10)):
            body.cone((0.0, sy, sz - 0.03), (0.0, sy + 0.05, sz + sh), 0.072, "plate_lt", segs=5)

        # Tight, contoured angular flank & shoulder-shield armor slabs hugging Rhyhorn's ribs
        for side in (1, -1):
            _bevel_armor_slab(body, (0.305 * side, -0.17, 0.44), 0.080, 0.195, 0.185, "plate_lt", "plate_dk", tilt_y_deg=76 * side, n_sides=6)
            _bevel_armor_slab(body, (0.325 * side, 0.05, 0.46), 0.082, 0.190, 0.190, "main", "plate_dk", tilt_y_deg=80 * side, n_sides=6)
            _bevel_armor_slab(body, (0.285 * side, 0.25, 0.42), 0.075, 0.175, 0.175, "plate_lt", "plate_dk", tilt_y_deg=74 * side, n_sides=6)

    # Chunky faceted armored rhino tail
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            [(0.0, 0.40, 0.38), (0.0, 0.56, 0.42), (0.0, 0.69, 0.50)],
            [(0.095, 0.088), (0.068, 0.062), (0.024, 0.022)],
            segs=6,
            samples=1,
            pal_fn=lambda k, _i: "plate_lt" if k == 1 else "plate_dk",
            cap_start="plate_dk",
            cap_end="plate_lt",
        )

    # Heavy wide-set pillar rock legs with beveled knee armor cuffs & blunt granite claws
    for is_f, ly in ((True, -0.21), (False, 0.26)):
        for side, tag in ((1, "arm_l" if is_f else "leg_l"), (-1, "arm_r" if is_f else "leg_r")):
            body.tag = tag
            lx = 0.28 * side
            L.quad_leg(body, is_f, side, tag, 0.28, ly, 0.36, 0.132, 0.108, "main", pal_foot="plate_dk")
            # Beveled knee armor cap seated solidly on leg front
            _bevel_armor_slab(body, (lx, ly - 0.075, 0.21), 0.105, 0.072, 0.092, "plate_lt", "plate_dk", tilt_x_deg=78, n_sides=5)
            for cx in (-0.044, 0.0, 0.044):
                body.cone(
                    (lx + cx, ly - 0.085, 0.038),
                    (lx + cx * 1.12, ly - 0.155, 0.022),
                    0.024,
                    "horn",
                    segs=5,
                )

    bones = [
        ("Root", None, (0.0, 0.05, 0.16), (0.0, 0.05, 0.42)),
        ("Body", "Root", (0.0, 0.05, 0.42), (0.0, -0.24, 0.44)),
        ("Head", "Body", (0.0, -0.28, 0.44), head_c),
        ("Tail", "Body", (0.0, 0.40, 0.38), (0.0, 0.68, 0.50)),
        ("Arm.L", "Body", (0.28, -0.21, 0.36), (0.28, -0.21, 0.02)),
        ("Arm.R", "Body", (-0.28, -0.21, 0.36), (-0.28, -0.21, 0.02)),
        ("Leg.L", "Root", (0.28, 0.26, 0.36), (0.28, 0.26, 0.02)),
        ("Leg.R", "Root", (-0.28, 0.26, 0.36), (-0.28, 0.26, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 13. #113 Chansey (plump rosy egg body + 3-tipped hair tufts + belly egg pouch)
# --------------------------------------------------------------------------------------
def build_chansey_overhaul(spec: dict):
    fc = (0.0, -0.075, 0.52)
    fr = (0.28, 0.28, 0.30)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"pouch": "#d86888", "egg": "#fdf6e6"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.024,
    )
    body.tag = "body"
    ch_sec = core.Sec(
        [
            (0.08, 0.02, 0.24, 0.22, 0.24),
            (0.24, 0.00, 0.34, 0.31, 0.33),
            (0.42, -0.02, 0.33, 0.30, 0.32),
            (0.58, -0.04, 0.27, 0.25, 0.27),
            (0.70, -0.04, 0.16, 0.15, 0.16),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([ch_sec.ring(z, 16) for z in ch_sec.z], lambda _k, _i: "main", cap_start="main", cap_end="main")
    # Dark-pink belly pouch cradling cream egg
    body.sphere((0.0, -0.25, 0.24), 0.17, 0.10, 0.12, "pouch", segs=12, rings=6)
    body.sphere((0.0, -0.28, 0.30), 0.11, 0.09, 0.13, "egg", segs=10, rings=6)
    # 3-tipped hair tufts on each side of head (kept on body tag to avoid balloon head-bone split)
    body.tag = "body"
    for side in (1, -1):
        for dz, dy, len_t in ((0.06, -0.02, 0.16), (0.0, 0.02, 0.19), (-0.06, 0.04, 0.15)):
            body.cone((0.22 * side, -0.02 + dy, 0.60 + dz), (0.38 * side, 0.02 + dy, 0.60 + dz), 0.042, "main", segs=6)

    body.tag = "tail"
    body.cone((0.0, 0.24, 0.22), (0.0, 0.42, 0.26), 0.068, "main", segs=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.28 * side, -0.06, 0.42), 0.065, 0.065), ((0.40 * side, -0.14, 0.36), 0.046, 0.042)], "main", segs=8, cap_start="main", cap_end="main")

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.14 * side, -0.06, 0.055), 0.088, 0.125, 0.055, "pouch", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.02, 0.62)),
        ("Head", "Body", (0.0, -0.04, 0.56), (0.0, -0.04, 0.74)),
        ("Tail", "Body", (0.0, 0.24, 0.22), (0.0, 0.42, 0.26)),
        ("Arm.L", "Body", (0.28, -0.06, 0.42), (0.40, -0.14, 0.36)),
        ("Arm.R", "Body", (-0.28, -0.06, 0.42), (-0.40, -0.14, 0.36)),
        ("Leg.L", "Root", (0.14, -0.04, 0.12), (0.14, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.14, -0.04, 0.12), (-0.14, -0.06, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


# --------------------------------------------------------------------------------------
# 14. #114 Tangela (intertwining dark-blue vine coils + red boots)
# --------------------------------------------------------------------------------------
def build_tangela_overhaul(spec: dict):
    fc = (0.0, -0.02, 0.43)
    fr = (0.24, 0.25, 0.24)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "core": "#0a0d16",
            "boot": "#e44c38",
            "sole": "#b83222",
            "vine_hi": "#5c96ea",
            "vine_dk": "#1d3d7a",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.68, 0.66),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.012,
    )
    body.tag = "body"
    # Deep-shadowed dark interior core hugging Joe's face seamlessly & anchoring every vine solidly
    body.sphere(fc, fr[0], fr[1], fr[2], "core", segs=12, rings=8)

    def _vine_loop(pts_list, r_tube, v_pal, samples=2):
        vecs = [Vector(p) for p in pts_list]
        radii = [(r_tube, r_tube)] * len(vecs)
        L.catmull_tube(body, vecs, radii, segs=6, samples=samples, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    def _vine_curl(pts_list, r_base, v_pal):
        """Tapered curling vine tendril rooted inside the core and curving playfully around the silhouette."""
        vecs = [Vector(p) for p in pts_list]
        n = len(vecs)
        radii = []
        for idx in range(n):
            t = idx / max(1, n - 1)
            r = r_base * (1.0 - 0.42 * (t ** 1.4))
            radii.append((r, r))
        L.catmull_tube(body, vecs, radii, segs=6, samples=2, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    # Dense, distinct crisscrossing spaghetti-vine mop (~30 crisp 6-sided flat-shaded tubular vines + curling tips)
    # Tightly rooted into the dark core sphere with contrasting shades and shadowed crevices between loops,
    # keeping Joe's face 100% framed and flush with zero gap from front, 3/4, or side!
    with L.mat_slot(body, "matte"):
        # --- Brow & crown wavy vine loops (top of head) ---
        _vine_loop([(-0.18, -0.14, 0.56), (-0.09, -0.23, 0.60), (0.00, -0.21, 0.64), (0.09, -0.23, 0.60), (0.18, -0.14, 0.56)], 0.036, "vine_hi")
        _vine_loop([(-0.22, -0.04, 0.59), (-0.11, -0.16, 0.68), (0.00, -0.10, 0.72), (0.11, -0.16, 0.68), (0.22, -0.04, 0.59)], 0.037, "main")
        _vine_loop([(-0.17, 0.07, 0.59), (-0.07, 0.00, 0.70), (0.07, 0.00, 0.70), (0.17, 0.07, 0.59)], 0.036, "vine_dk")
        _vine_loop([(-0.14, 0.14, 0.57), (0.00, 0.10, 0.68), (0.14, 0.14, 0.57)], 0.036, "vine_hi")

        # --- Chin & lower-front interlocking vine loops ---
        _vine_loop([(-0.19, -0.15, 0.30), (-0.09, -0.24, 0.26), (0.00, -0.22, 0.22), (0.09, -0.24, 0.26), (0.19, -0.15, 0.30)], 0.036, "main")
        _vine_loop([(-0.23, -0.05, 0.27), (-0.12, -0.17, 0.19), (0.00, -0.20, 0.20), (0.12, -0.17, 0.19), (0.23, -0.05, 0.27)], 0.037, "vine_dk")
        _vine_loop([(-0.16, 0.05, 0.22), (-0.06, -0.06, 0.16), (0.06, -0.06, 0.16), (0.16, 0.05, 0.22)], 0.035, "vine_hi")

        # --- Symmetric side tangles, diagonal crossovers & iconic curling silhouette tendrils ---
        for side in (1, -1):
            # Inner wavy cheek vine hugging right around Joe's shadowed face opening
            _vine_loop(
                [
                    (0.11 * side, -0.16, 0.59),
                    (0.19 * side, -0.22, 0.50),
                    (0.18 * side, -0.20, 0.41),
                    (0.19 * side, -0.21, 0.32),
                    (0.11 * side, -0.15, 0.25),
                ],
                0.035,
                "vine_hi",
            )
            # Second cheek-side wrap bridging front face rim to flank so 3/4 view is lushly covered
            _vine_loop(
                [
                    (0.14 * side, -0.14, 0.58),
                    (0.25 * side, -0.16, 0.48),
                    (0.26 * side, -0.14, 0.37),
                    (0.16 * side, -0.14, 0.26),
                ],
                0.036,
                "vine_dk",
            )
            # Mid-flank diagonal crossover vine (front-top to rear-bottom)
            _vine_loop(
                [
                    (0.16 * side, -0.10, 0.60),
                    (0.29 * side, -0.11, 0.51),
                    (0.31 * side, -0.01, 0.41),
                    (0.26 * side, 0.10, 0.30),
                    (0.14 * side, 0.14, 0.24),
                ],
                0.037,
                "main",
            )
            # Counter-diagonal crossover vine (rear-top to front-bottom) creating classic woven look
            _vine_loop(
                [
                    (0.14 * side, 0.11, 0.60),
                    (0.28 * side, 0.08, 0.50),
                    (0.32 * side, -0.03, 0.38),
                    (0.26 * side, -0.13, 0.27),
                    (0.14 * side, -0.09, 0.21),
                ],
                0.036,
                "vine_dk",
            )
            # Outer mid-belly bulging loop
            _vine_loop(
                [
                    (0.17 * side, -0.04, 0.54),
                    (0.33 * side, -0.07, 0.46),
                    (0.31 * side, 0.03, 0.35),
                    (0.18 * side, 0.06, 0.26),
                ],
                0.036,
                "vine_hi",
            )
            # Upper temple looping crest vine
            _vine_loop(
                [
                    (0.06 * side, -0.06, 0.64),
                    (0.18 * side, -0.10, 0.67),
                    (0.27 * side, 0.00, 0.59),
                    (0.21 * side, 0.12, 0.48),
                ],
                0.035,
                "main",
            )
            # Rear-flank vertical loop
            _vine_loop(
                [
                    (0.13 * side, 0.13, 0.56),
                    (0.24 * side, 0.16, 0.45),
                    (0.22 * side, 0.16, 0.32),
                    (0.12 * side, 0.11, 0.23),
                ],
                0.036,
                "main",
            )
            # Iconic curling silhouette vine tips (4 per side: crown, upper-side, lower-cheek, rear-hip)
            _vine_curl(
                [
                    (0.09 * side, -0.04, 0.62),
                    (0.16 * side, -0.07, 0.72),
                    (0.24 * side, -0.09, 0.74),
                    (0.27 * side, -0.07, 0.68),
                ],
                0.033,
                "vine_hi",
            )
            _vine_curl(
                [
                    (0.20 * side, -0.06, 0.48),
                    (0.33 * side, -0.10, 0.52),
                    (0.39 * side, -0.07, 0.45),
                    (0.36 * side, -0.04, 0.38),
                ],
                0.033,
                "main",
            )
            _vine_curl(
                [
                    (0.20 * side, -0.08, 0.32),
                    (0.33 * side, -0.11, 0.29),
                    (0.36 * side, -0.08, 0.22),
                    (0.30 * side, -0.06, 0.19),
                ],
                0.032,
                "vine_dk",
            )
            _vine_curl(
                [
                    (0.17 * side, 0.09, 0.44),
                    (0.29 * side, 0.16, 0.46),
                    (0.33 * side, 0.20, 0.39),
                    (0.28 * side, 0.21, 0.33),
                ],
                0.032,
                "vine_hi",
            )

        # --- Back criss-crossing vine tangle (rooted solidly into dark core) ---
        _vine_loop([(-0.18, 0.07, 0.56), (-0.08, 0.21, 0.58), (0.08, 0.19, 0.54), (0.18, 0.07, 0.56)], 0.036, "vine_dk")
        _vine_loop([(-0.21, 0.04, 0.44), (-0.10, 0.22, 0.46), (0.10, 0.22, 0.46), (0.21, 0.04, 0.44)], 0.037, "vine_hi")
        _vine_loop([(-0.19, 0.06, 0.31), (-0.09, 0.21, 0.33), (0.09, 0.21, 0.33), (0.19, 0.06, 0.31)], 0.036, "main")
        _vine_loop([(0.00, 0.07, 0.62), (0.04, 0.22, 0.51), (-0.04, 0.22, 0.37), (0.00, 0.07, 0.24)], 0.037, "main")
        _vine_loop([(-0.12, 0.13, 0.58), (0.00, 0.24, 0.44), (0.12, 0.13, 0.28)], 0.035, "vine_dk")
        _vine_loop([(0.12, 0.13, 0.58), (0.00, 0.23, 0.42), (-0.12, 0.13, 0.28)], 0.035, "vine_hi")

    # Cute bold red-orange sneakers/boots with crisp soles seated deeply into core & grounded at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.12 * side
        with L.mat_slot(body, "matte"):
            body.limb([((lx, 0.0, 0.32), 0.048, 0.048), ((lx, -0.02, 0.09), 0.042, 0.042)], "core", segs=8)
            body.sphere((lx, -0.055, 0.058), 0.072, 0.105, 0.050, "boot", segs=12, rings=7)
            body.sphere((lx, -0.055, 0.018), 0.074, 0.108, 0.018, "sole", segs=12, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.02, 0.56)),
        ("Head", "Body", (0.0, -0.04, 0.43), (0.0, -0.04, 0.62)),
        ("Tail", "Body", (0.0, 0.18, 0.43), (0.0, 0.34, 0.43)),
        ("Arm.L", "Body", (0.24, 0.0, 0.43), (0.34, -0.06, 0.43)),
        ("Arm.R", "Body", (-0.24, 0.0, 0.43), (-0.34, -0.06, 0.43)),
        ("Leg.L", "Root", (0.12, 0.0, 0.28), (0.12, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.28), (-0.12, -0.05, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


# --------------------------------------------------------------------------------------
# 15. #115 Kangaskhan (armored kangaroo-dino + Baby Joe peeking from belly pouch x2!)
# --------------------------------------------------------------------------------------
def build_kangaskhan_overhaul(spec: dict):
    head_c = (0.0, -0.10, 0.98)
    head_r = (0.172, 0.160, 0.146)
    baby_c = (0.0, -0.305, 0.505)
    baby_r = (0.118, 0.106, 0.104)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#a88d70",
            "dark": "#78624d",
            "claw": "#f6f0df",
            "armor": "#564132",
            "belly": "#ecdfb9",
            "baby_fur": "#a89dc6",
            "baby_dk": "#7b6f9b",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="armor",
        sculpt_scale=(0.76, 0.72),
        extra_sculpted_heads=[("body", baby_c, baby_r, "baby_fur", None, (0.82, 0.80))],
    )
    # Sculpted dark-chocolate helmet crest plates, brow arches & BIG upright kangaroo ears!
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.82), 0.174, 0.166, 0.082, "armor", segs=12, rings=6)
        body.sphere((0.0, head_c[1] + 0.09, head_c[2] + head_r[2] * 0.58), 0.156, 0.148, 0.092, "armor", segs=10, rings=5)
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.105 * side, head_c[1] + 0.02, head_c[2] + 0.09),
                (0.220 * side, head_c[1] + 0.03, head_c[2] + 0.21),
                (0.320 * side, head_c[1] + 0.05, head_c[2] + 0.30),
                0.102,
                0.124,
                0.040,
                "main",
                "armor",
                up_hint=Vector((0, -1, 0.22)),
            )
            body.sphere((0.200 * side, head_c[1] - 0.008, head_c[2] + 0.188), 0.048, 0.020, 0.058, "belly", segs=7, rings=4)
            body.cone(
                (0.04 * side, head_c[1] - 0.12, head_c[2] + 0.11),
                (0.14 * side, head_c[1] - 0.07, head_c[2] + 0.15),
                (0.034, 0.014),
                "armor",
                segs=5,
            )

    # Broad-hipped athletic kangaroo-dinosaur kaiju torso (wide powerful hips tapering up to muscular chest!)
    body.tag = "body"
    hip_z, top_z = 0.25, 0.84
    segs = 20
    torso = core.Sec(
        [
            (hip_z - 0.06, 0.04, 0.320, 0.285, 0.305),
            (hip_z + 0.09, 0.010, 0.405, 0.355, 0.360),
            (hip_z + 0.24, -0.015, 0.355, 0.315, 0.320),
            (hip_z + 0.40, -0.030, 0.280, 0.250, 0.260),
            (top_z - 0.08, -0.055, 0.235, 0.205, 0.215),
            (top_z, -0.075, 0.138, 0.126, 0.135),
        ],
        pf=0.90,
        pb=1.0,
    )
    wide_i = core.ring_front_set(segs, 4)
    narrow_i = core.ring_front_set(segs, 3)

    def kang_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_i:
            return "belly"
        if k == 3 and i in narrow_i:
            return "belly"
        return "main"

    body.loft([torso.ring(z, segs) for z in torso.z], kang_pal, cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.128, 0.118, head_c, (1, 1, 1), "main", pal_front="belly", head_r=head_r)

    # Layered dark-chocolate segmented dorsal armor plates down back
    for dz_a, rx_a in ((0.74, 0.20), (0.62, 0.24), (0.49, 0.25), (0.37, 0.22)):
        body.sphere((0.0, 0.22, dz_a), rx_a, 0.110, 0.074, "armor", segs=10, rings=5)

    # Plush sculpted cream marsupial belly pouch + contoured rim cradling expressive Baby Joe!
    body.sphere((0.0, -0.285, 0.345), 0.230, 0.155, 0.148, "belly", segs=14, rings=7)
    L.catmull_tube(
        body,
        [
            (-0.195, -0.255, 0.440),
            (-0.110, -0.365, 0.402),
            (0.0, -0.400, 0.390),
            (0.110, -0.365, 0.402),
            (0.195, -0.255, 0.440),
        ],
        [(0.040, 0.036), (0.046, 0.038), (0.048, 0.040), (0.046, 0.038), (0.040, 0.036)],
        segs=8,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )
    # Baby Joe's perky triangular kangaroo ears, crown crest & cute arms resting atop pouch rim!
    body.sphere((baby_c[0], baby_c[1] + 0.02, baby_c[2] + baby_r[2] * 0.80), 0.098, 0.088, 0.040, "baby_dk", segs=8, rings=4)
    for side in (1, -1):
        body.cone(
            (0.068 * side, baby_c[1] + 0.015, baby_c[2] + 0.065),
            (0.162 * side, baby_c[1] + 0.035, baby_c[2] + 0.168),
            (0.046, 0.008),
            "baby_fur",
            segs=6,
        )
        # Cute little lavender baby arm & paw propped proudly on the pouch rim!
        L.catmull_tube(
            body,
            [(0.075 * side, -0.315, 0.435), (0.108 * side, -0.375, 0.420), (0.105 * side, -0.398, 0.415)],
            [(0.034, 0.032), (0.032, 0.030), (0.034, 0.030)],
            segs=7,
            samples=1,
            pal_fn="baby_fur",
            cap_start="baby_fur",
            cap_end="baby_fur",
        )

    # Massive sweeping armored kangaroo tail
    body.tag = "tail"
    L.catmull_tube(
        body,
        [(0.0, 0.22, 0.28), (0.0, 0.54, 0.21), (0.0, 0.84, 0.29), (0.0, 1.02, 0.40)],
        [(0.185, 0.175), (0.132, 0.125), (0.078, 0.074), (0.024, 0.024)],
        segs=10,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )
    for ty_t, tz_t, rt in ((0.44, 0.30, 0.082), (0.66, 0.30, 0.064)):
        body.sphere((0.0, ty_t, tz_t), rt, 0.088, 0.046, "armor", segs=8, rings=4)

    # Bold sculpted armored shoulder pauldrons + BIG raised protective mama-protector 3-clawed arms!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        # Multi-tiered chocolate shoulder armor pauldrons
        body.sphere((0.255 * side, -0.02, 0.72), 0.132, 0.118, 0.102, "armor", segs=10, rings=6)
        body.sphere((0.325 * side, -0.03, 0.67), 0.112, 0.102, 0.076, "armor", segs=9, rings=5)
        sh = Vector((0.26 * side, -0.03, 0.68))
        el = Vector((0.45 * side, -0.10, 0.62))
        hd = Vector((0.43 * side, -0.26, 0.72))
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.092, 0.088), (0.078, 0.074), (0.070, 0.066)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere(hd, 0.072, 0.070, 0.064, "main", segs=8, rings=5)
        for c_off in (-0.030, 0.0, 0.030):
            body.cone(
                (hd.x + c_off, hd.y - 0.03, hd.z + 0.01),
                (hd.x + c_off * 1.15, hd.y - 0.115, hd.z + 0.045),
                (0.022, 0.005),
                "claw",
                segs=5,
            )

    # Thick heavy stomping kangaroo thighs & big 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        L.biped_leg(
            body,
            side,
            tag,
            0.240,
            0.29,
            0.145,
            0.102,
            "main",
            pal_foot="main",
            pal_claw="claw",
            claw_count=3,
            foot_size=(0.168, 0.240, 0.078),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.04, 0.80)),
        ("Head", "Body", (0.0, -0.06, 0.80), head_c),
        ("Tail", "Body", (0.0, 0.22, 0.28), (0.0, 0.94, 0.36)),
        ("Arm.L", "Body", (0.26, -0.03, 0.68), (0.43, -0.26, 0.72)),
        ("Arm.R", "Body", (-0.26, -0.03, 0.68), (-0.43, -0.26, 0.72)),
        ("Leg.L", "Root", (0.240, 0.0, 0.29), (0.240, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.240, 0.0, 0.29), (-0.240, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 16. #120 Staryu & #121 Starmie (beveled crystal-faceted sea stars + ornate gold bezel + Joe face)
# --------------------------------------------------------------------------------------
def _sculpted_star_layer(
    part: core.Part,
    center: tuple[float, float, float],
    arm_len: float,
    arm_w: float,
    arm_d: float,
    angle_offset_deg: float,
    pal_hi: str,
    pal_mid: str,
    pal_dk: str,
    arm_tags: list[str] | None = None,
):
    """5 richly beveled multi-station faceted crystal star arms radiating from a central hub."""
    cx, cy, cz = center
    # Central beveled hub core gluing all 5 arms solidly together
    part.tag = "body"
    part.sphere((cx, cy, cz), arm_w * 1.32, arm_d * 1.15, arm_w * 1.32, pal_mid, segs=12, rings=7)
    for k in range(5):
        if arm_tags is not None:
            part.tag = arm_tags[k]
        ang = math.radians(angle_offset_deg + k * 72.0)
        ux, uz = math.sin(ang), math.cos(ang)
        px, pz = math.cos(ang), -math.sin(ang)  # perpendicular in XZ plane
        # 7 stations along arm for rich beveled facet density (~1,700-2,600 tris)
        stations = [
            (0.06 * arm_len, arm_w * 0.98, arm_d * 0.94),
            (0.22 * arm_len, arm_w * 0.90, arm_d * 0.88),
            (0.40 * arm_len, arm_w * 0.76, arm_d * 0.78),
            (0.58 * arm_len, arm_w * 0.58, arm_d * 0.64),
            (0.74 * arm_len, arm_w * 0.39, arm_d * 0.46),
            (0.88 * arm_len, arm_w * 0.21, arm_d * 0.27),
            (1.00 * arm_len, arm_w * 0.06, arm_d * 0.10),
        ]
        # Crisp octagonal diamond-bevel cross-section for jewel-like flat-shaded star facets
        profile = [
            (0.0, -1.00),    # front central keel ridge
            (0.62, -0.62),   # front-right bevel
            (1.00, 0.0),     # right sharp flank edge
            (0.62, 0.62),    # back-right bevel
            (0.0, 1.00),     # back central keel ridge
            (-0.62, 0.62),   # back-left bevel
            (-1.00, 0.0),    # left sharp flank edge
            (-0.62, -0.62),  # front-left bevel
        ]
        rings = []
        for dist, rw, rd in stations:
            ox = cx + ux * dist
            oz = cz + uz * dist
            ring = []
            for sx, sy in profile:
                ring.append(Vector((ox + px * sx * rw, cy + sy * rd, oz + pz * sx * rw)))
            rings.append(ring)

        def arm_pal(st_idx: int, i: int) -> str:
            # Strictly symmetric L/R: quads 0 (0->1) & 7 (7->0) are the front keel pair;
            # quads 3 (3->4) & 4 (4->5) are the rear keel pair!
            if st_idx >= 4:
                return pal_hi
            if i in (0, 7):
                return pal_hi if st_idx in (1, 2) else pal_mid
            if i in (3, 4):
                return pal_dk
            return pal_mid

        part.loft(rings, arm_pal, cap_start=pal_dk, cap_end=pal_hi)
    part.tag = "body"


def build_starfish_overhaul(spec: dict):
    """Crisp jewel-faceted Staryujoe (#120) & double-layered Starmiejoe (#121)
    with sculpted metallic gold bezel collar, ruby crystal accents, and clean Joe face.
    """
    is_starmie = spec["id"] == "starmiejoe"
    cz = 0.52 if is_starmie else 0.50
    flush_c = (0.0, -0.068, cz)
    flush_r = (0.168, 0.135, 0.168)
    pal_extra = (
        {
            "arm_mid": "#7b52b8",
            "arm_hi": "#9b74d8",
            "arm_dk": "#523285",
            "rear_mid": "#482678",
            "rear_hi": "#6741a2",
            "rear_dk": "#361a5e",
            "gold": "#eab63e",
            "gold_dk": "#b8821c",
            "gem": "#e11d48",
        }
        if is_starmie
        else {
            "arm_mid": "#b58b4e",
            "arm_hi": "#d2ac6e",
            "arm_dk": "#805e2e",
            "gold": "#eab63e",
            "gold_dk": "#b8821c",
            "gem": "#e11d48",
        }
    )
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.82, 0.82),
        flush_tag="body",
        flush_rim="gold",
        flush_rim_width=0.026,
        flush_protrude=0.018,
    )

    arm_tags = ["body", "arm_l", "leg_l", "leg_r", "arm_r"]
    with L.mat_slot(body, "matte"):
        _sculpted_star_layer(
            body,
            (0.0, 0.035, cz),
            arm_len=0.55 if is_starmie else 0.53,
            arm_w=0.148 if is_starmie else 0.165,
            arm_d=0.125 if is_starmie else 0.138,
            angle_offset_deg=0.0,
            pal_hi="arm_hi",
            pal_mid="arm_mid",
            pal_dk="arm_dk",
            arm_tags=arm_tags,
        )
        if is_starmie:
            # Counter-rotated secondary royal-indigo rear star solidly fused at the hub
            _sculpted_star_layer(
                body,
                (0.0, 0.125, cz),
                arm_len=0.52,
                arm_w=0.140,
                arm_d=0.110,
                angle_offset_deg=36.0,
                pal_hi="rear_hi",
                pal_mid="rear_mid",
                pal_dk="rear_dk",
                arm_tags=["tail"] * 5,
            )

    # Ornate metallic gold hub collar, stepped bezel ring & arm clasp straps framing Joe's face
    body.tag = "body"
    with L.mat_slot(body, "metal"):
        # Central golden medallion body backing Joe's face cleanly
        body.sphere((0.0, -0.025, cz), 0.195, 0.142, 0.195, "gold", segs=14, rings=8)
        # Stepped dodecagonal outer bezel collar
        n_bez = 12
        bez_rings = []
        for y_b, r_b in ((-0.105, 0.172), (-0.072, 0.212), (0.010, 0.228), (0.068, 0.185)):
            bez_rings.append(
                [Vector((r_b * math.cos(2 * math.pi * i / n_bez), y_b, cz + r_b * math.sin(2 * math.pi * i / n_bez))) for i in range(n_bez)]
            )
        body.loft(bez_rings, lambda k, _i: "gold" if k < 2 else "gold_dk", closed=True)

        # Crisp gold mounting clasps gripping each valley between the star arms
        n_clasps = 10 if is_starmie else 5
        for c_i in range(n_clasps):
            ang = math.radians(36.0 + c_i * (360.0 / n_clasps))
            sx_c, sz_c = math.sin(ang), math.cos(ang)
            body.limb(
                [
                    ((sx_c * 0.175, -0.045, cz + sz_c * 0.175), 0.032, 0.024),
                    ((sx_c * (0.285 if is_starmie else 0.268), 0.015, cz + sz_c * (0.285 if is_starmie else 0.268)), 0.024, 0.018),
                ],
                "gold",
                segs=6,
                cap_start="gold",
                cap_end="gold_dk",
            )

        # Gold crown prong seat at bottom (and top for Starmie) holding faceted ruby crystal jewels
        gem_locs = [(0.0, -0.108, cz - 0.200)] + ([(0.0, -0.102, cz + 0.200)] if is_starmie else [])
        for gx, gy, gz in gem_locs:
            body.sphere((gx, gy + 0.018, gz), 0.058, 0.038, 0.058, "gold", segs=8, rings=5)

    with L.mat_slot(body, "emissive"):
        body.tag = "body"
        for gx, gy, gz in gem_locs:
            body.sphere((gx, gy, gz), 0.044, 0.036, 0.044, "gem", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.035, 0.14), (0.0, 0.035, cz)),
        ("Body", "Root", (0.0, 0.035, cz), (0.0, 0.035, cz + 0.26)),
        ("Head", "Body", (0.0, 0.035, cz + 0.14), (0.0, 0.035, cz + 0.44)),
        ("Tail", "Body", (0.0, 0.125, cz), (0.0, 0.30, cz)),
        ("Arm.L", "Body", (0.14, 0.035, cz + 0.04), (0.46, 0.035, cz + 0.14)),
        ("Arm.R", "Body", (-0.14, 0.035, cz + 0.04), (-0.46, 0.035, cz + 0.14)),
        ("Leg.L", "Body", (0.08, 0.035, cz - 0.10), (0.28, 0.035, cz - 0.40)),
        ("Leg.R", "Body", (-0.08, 0.035, cz - 0.10), (-0.28, 0.035, cz - 0.40)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="starfish", face_target=(0.0, -0.14, cz))


# --------------------------------------------------------------------------------------
# 21. #109 Koffing (v31 faceted jewel-sphere + sculpted crater vents + 2x 4-lobe smog)
# --------------------------------------------------------------------------------------
def build_koffing_overhaul(spec: dict):
    c = (0.0, 0.0, 0.50)
    r = 0.275
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gas_main": "#8f70b8",
            "gas_dk": "#5c4282",
            "crater_rim": "#a78ad0",
            "crater_in": "#2f2146",
            "smoke": "#dcd69a",
            "smoke_lt": "#ece8be",
            "skull_cream": "#f2eed6",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r * 0.99, r * 0.99, r * 0.99),
        flush_scale=(0.70, 0.68),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )

    def _koffing_vent(dir_v: tuple[float, float, float], vent_r: float, vent_h: float):
        """Sculpted volcanic gas crater nozzle rooted inside the sphere with recessed dark vent mouth."""
        d = Vector(dir_v).normalized()
        u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
        c_v = Vector(c)
        p0 = c_v + d * (r * 0.80)
        p1 = c_v + d * (r + vent_h * 0.45)
        p2 = c_v + d * (r + vent_h)
        p3 = c_v + d * (r + vent_h * 0.58)
        rings = [
            core.axis_ring(p0, u, v, vent_r * 1.32, vent_r * 1.32, 10),
            core.axis_ring(p1, u, v, vent_r * 1.16, vent_r * 1.16, 10),
            core.axis_ring(p2, u, v, vent_r * 0.98, vent_r * 0.98, 10),
            core.axis_ring(p2 - d * 0.004, u, v, vent_r * 0.58, vent_r * 0.58, 10),
            core.axis_ring(p3, u, v, vent_r * 0.42, vent_r * 0.42, 10),
        ]
        body.loft(
            rings,
            lambda k, _i: "crater_in" if k >= 3 else ("crater_rim" if k == 2 else "gas_dk"),
            closed=True,
            cap_start="gas_dk",
            cap_end="crater_in",
        )

    with L.mat_slot(body, "matte"):
        body.tag = "body"
        # Crisp faceted 14-seg x 9-ring violet gas-mine body
        body.sphere(c, r, r, r, "gas_main", segs=14, rings=9)

        # Evenly placed raised volcanic crater vents around the sphere (clear of Joe face & skull)
        for dx, dy, dz, vr, vh in (
            (-0.74, 0.08, 0.66, 0.070, 0.062),
            (0.74, 0.08, 0.66, 0.070, 0.062),
            (0.00, 0.45, 0.89, 0.064, 0.056),
            (-0.78, 0.52, -0.22, 0.060, 0.052),
            (0.78, 0.52, -0.22, 0.060, 0.052),
            (-0.62, -0.28, -0.73, 0.060, 0.052),
            (0.62, -0.28, -0.73, 0.060, 0.052),
            (0.00, 0.72, -0.68, 0.058, 0.050),
        ):
            _koffing_vent((dx, dy, dz), vr, vh)

        # Symmetric cream skull-and-crossbones emblem cleanly seated on lower-front belly
        sk_c = (0.0, -r * 0.76, c[2] - r * 0.62)
        body.sphere(sk_c, 0.052, 0.032, 0.042, "skull_cream", segs=10, rings=6)
        body.sphere((0.0, -r * 0.73, c[2] - r * 0.72), 0.029, 0.024, 0.021, "skull_cream", segs=8, rings=5)
        for s in (1, -1):
            body.sphere((0.020 * s, -r * 0.86, c[2] - r * 0.61), 0.011, 0.008, 0.011, "crater_in", segs=6, rings=4)
            p_lo = (-0.068 * s, -r * 0.70, sk_c[2] - 0.052)
            p_hi = (0.068 * s, -r * 0.70, sk_c[2] - 0.010)
            body.limb([(p_lo, 0.015, 0.015), (p_hi, 0.015, 0.015)], "skull_cream", segs=8)
            body.sphere(p_lo, 0.020, 0.016, 0.018, "skull_cream", segs=8, rings=5)
            body.sphere(p_hi, 0.020, 0.016, 0.018, "skull_cream", segs=8, rings=5)

        # 2 detached floating billowing 4-lobe golden-chartreuse/pale-olive smog clouds (~0.10-0.12m clear)
        smog_clouds = (
            (
                ((-0.40, 0.05, 0.85), 0.082, "smoke"),
                ((-0.34, 0.07, 0.91), 0.062, "smoke_lt"),
                ((-0.47, 0.04, 0.89), 0.058, "smoke_lt"),
                ((-0.37, 0.03, 0.79), 0.046, "smoke"),
            ),
            (
                ((0.41, 0.06, 0.81), 0.078, "smoke"),
                ((0.36, 0.08, 0.87), 0.058, "smoke_lt"),
                ((0.48, 0.05, 0.84), 0.054, "smoke_lt"),
                ((0.38, 0.04, 0.75), 0.044, "smoke"),
            ),
        )
        for cloud in smog_clouds:
            for pt, rad, pcol in cloud:
                body.sphere(pt, rad, rad * 0.88, rad * 0.92, pcol, segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), c),
        ("Head", "Body", c, (0.0, -0.04, c[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.46), (0.0, 0.34, 0.46)),
        ("Arm.L", "Body", (0.14, 0.0, 0.46), (0.44, 0.05, 0.86)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.46), (-0.44, 0.05, 0.88)),
        ("Leg.L", "Root", (0.14, 0.0, 0.24), (0.14, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.24), (-0.14, 0.0, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


# --------------------------------------------------------------------------------------
# 22. #116 Horsea (v31 S-curved seahorse + spiral tail + cheek/dorsal fins + flared snout)
# --------------------------------------------------------------------------------------
def build_horsea_overhaul(spec: dict):
    head_c = (0.0, -0.08, 0.64)
    head_r = (0.155, 0.148, 0.135)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "sea_blue": "#4fb4e8",
            "sea_dk": "#2673a8",
            "sea_cream": "#f7e3a1",
            "sea_cream_lt": "#fcf2cf",
            "sea_cream_rib": "#cbb574",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sea_blue",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Flared cream-tipped trumpet snout cleanly below Joe's chin (zero face clipping)
        sn0 = Vector((0.0, head_c[1] - head_r[1] * 0.64, head_c[2] - head_r[2] * 0.74))
        sn1 = Vector((0.0, head_c[1] - head_r[1] * 1.45, head_c[2] - head_r[2] * 0.88))
        sn2 = Vector((0.0, head_c[1] - head_r[1] * 2.22, head_c[2] - head_r[2] * 1.02))
        L.catmull_tube(
            body,
            [sn0, sn1, sn2],
            [(0.042, 0.040), (0.025, 0.025), (0.048, 0.046)],
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "sea_cream" if k >= 4 else "sea_blue",
            cap_start="sea_blue",
            cap_end="sea_dk",
        )

        # Crisp pointed cheek fins on both sides of head (scalloped fan)
        for side in (1, -1):
            cf_root = [
                (0.102 * side, head_c[1] + 0.01, head_c[2] + 0.058),
                (0.114 * side, head_c[1] + 0.02, head_c[2] + 0.016),
                (0.112 * side, head_c[1] + 0.02, head_c[2] - 0.026),
                (0.098 * side, head_c[1] + 0.01, head_c[2] - 0.062),
            ]
            cf_tip = [
                (0.228 * side, head_c[1] + 0.14, head_c[2] + 0.115),
                (0.252 * side, head_c[1] + 0.18, head_c[2] + 0.036),
                (0.238 * side, head_c[1] + 0.17, head_c[2] - 0.036),
                (0.195 * side, head_c[1] + 0.13, head_c[2] - 0.090),
            ]
            L.b5b_ribbon_fin(
                body,
                cf_root,
                cf_tip,
                Vector((0.35 * side, 0.78, 0.52)),
                0.018,
                lambda r, _j: "sea_dk" if r == 0 else "sea_blue",
                "sea_dk",
                rows=3,
                wave=0.010,
                scallop=0.28,
                rise=0.0,
            )

        # Delicate dorsal head crest fin
        hc_root = [(0.0, head_c[1] + 0.01 + 0.032 * i, head_c[2] + head_r[2] * 0.72 - 0.036 * i) for i in range(4)]
        hc_tip = [(0.0, head_c[1] + 0.12 + 0.036 * i, head_c[2] + head_r[2] * 1.42 - 0.058 * i) for i in range(4)]
        L.b5b_ribbon_fin(
            body,
            hc_root,
            hc_tip,
            Vector((1.0, 0.0, 0.0)),
            0.018,
            lambda r, _j: "sea_dk" if r == 0 else "sea_blue",
            "sea_dk",
            rows=3,
            wave=0.0,
            scallop=0.22,
            rise=0.0,
        )

    # Graceful S-curved turquoise-blue seahorse body + tightly coiled spiral tail
    # with flush integrated segmented cream belly facets wrapping the front curve
    ctrl = [
        (0.0, -0.06, head_c[2] - 0.09),
        (0.0, -0.10, 0.46),
        (0.0, -0.05, 0.30),
        (0.0, 0.09, 0.16),
        (0.0, 0.25, 0.12),
        (0.0, 0.37, 0.20),
        (0.0, 0.35, 0.31),
        (0.0, 0.24, 0.32),
        (0.0, 0.21, 0.23),
        (0.0, 0.27, 0.19),
    ]
    rads = [0.098, 0.148, 0.156, 0.114, 0.080, 0.058, 0.044, 0.032, 0.022, 0.015]

    def _horsea_belly_pal(k: int, i: int, _c_mid, _p_mid) -> str:
        if 3 <= k <= 15:
            front_i = {5, 6, 7, 8, 9, 10} if 4 <= k <= 12 else {6, 7, 8, 9}
            if i in front_i:
                return "sea_cream_rib" if k in (5, 8, 11, 14) else "sea_cream"
        return "sea_blue"

    with L.mat_slot(body, "matte"):
        pts, _ = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=16,
            samples=4,
            tag_fn=lambda t: "tail" if t > 0.52 else "body",
            cap_start="sea_blue",
            cap_end="sea_blue",
            pal_pos_fn=_horsea_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.52)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.28, b_a="Body", b_b="Tail")

        # Fanned delicate cream-and-blue dorsal wing-fin cleanly seated into back spine
        body.tag = "body"
        d_root = [(0.0, -0.01 + 0.028 * i, 0.49 - 0.052 * i) for i in range(5)]
        d_tip = [(0.0, 0.30 + 0.032 * i, 0.56 - 0.072 * i) for i in range(5)]
        L.b5b_ribbon_fin(
            body,
            d_root,
            d_tip,
            Vector((1.0, 0.0, 0.0)),
            0.020,
            lambda r, _j: "sea_blue" if r == 0 else "sea_cream_lt",
            "sea_dk",
            rows=4,
            wave=0.014,
            scallop=0.20,
            rise=0.0,
        )
        for r_pt, t_pt in ((d_root[0], d_tip[0]), (d_root[2], d_tip[2]), (d_root[4], d_tip[4])):
            end_pt = Vector(r_pt).lerp(Vector(t_pt), 0.92)
            body.limb([(r_pt, 0.013, 0.013), (end_pt, 0.005, 0.005)], "sea_blue", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.09)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.09), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.35, 0.20)),
        ("Arm.L", "Body", (0.03, 0.05, 0.42), (0.20, 0.24, 0.44)),
        ("Arm.R", "Body", (-0.03, 0.05, 0.42), (-0.20, 0.24, 0.44)),
        ("Leg.L", "Root", (0.10, 0.0, 0.20), (0.10, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.20), (-0.10, 0.0, 0.04)),
    ]
    L.finish_late_creature(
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
# 23. #117 Seadra (v31 fierce S-curved dragon-seahorse + triple-spined crest/fins + spiked tail)
# --------------------------------------------------------------------------------------
def build_seadra_overhaul(spec: dict):
    head_c = (0.0, -0.09, 0.70)
    head_r = (0.160, 0.152, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "sea_blue": "#4294d8",
            "sea_dk": "#245ca0",
            "sea_cream": "#e6dcb6",
            "sea_cream_lt": "#f5eed2",
            "sea_cream_rib": "#bfb38a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sea_blue",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Flared long trumpet snout cleanly below Joe's chin (zero face clipping)
        sn0 = Vector((0.0, head_c[1] - head_r[1] * 0.62, head_c[2] - head_r[2] * 0.74))
        sn1 = Vector((0.0, head_c[1] - head_r[1] * 1.65, head_c[2] - head_r[2] * 0.86))
        sn2 = Vector((0.0, head_c[1] - head_r[1] * 2.65, head_c[2] - head_r[2] * 0.96))
        L.catmull_tube(
            body,
            [sn0, sn1, sn2],
            [(0.044, 0.042), (0.026, 0.026), (0.050, 0.048)],
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "sea_dk" if k >= 4 else "sea_blue",
            cap_start="sea_blue",
            cap_end="sea_dk",
        )

        # Twin sweeping triple-spined cheek fins (webbed coral dragon fins, zero protruding sticks)
        for side in (1, -1):
            cf_root = [
                (0.095 * side, head_c[1] + 0.02, head_c[2] + 0.072),
                (0.110 * side, head_c[1] + 0.03, head_c[2] + 0.005),
                (0.100 * side, head_c[1] + 0.02, head_c[2] - 0.062),
            ]
            cf_tip = [
                (0.320 * side, head_c[1] + 0.25, head_c[2] + 0.165),
                (0.360 * side, head_c[1] + 0.29, head_c[2] + 0.025),
                (0.290 * side, head_c[1] + 0.23, head_c[2] - 0.110),
            ]
            L.b5b_ribbon_fin(
                body,
                cf_root,
                cf_tip,
                Vector((0.30 * side, 0.72, 0.60)),
                0.022,
                lambda r, _j: "sea_dk" if r == 0 else "sea_blue",
                "sea_dk",
                rows=4,
                wave=0.014,
                scallop=0.22,
                rise=0.0,
            )
            for r_pt, t_pt in zip(cf_root, cf_tip):
                end_pt = Vector(r_pt).lerp(Vector(t_pt), 0.94)
                body.limb([(r_pt, 0.020, 0.020), (end_pt, 0.006, 0.006)], "sea_dk", segs=6)

        # Sweeping 3-spined dorsal dragon head crest angled back & outward + side flares
        for ang_deg, h_s, w_c, y_back in ((-38, 0.22, 0.062, 0.28), (0, 0.21, 0.056, 0.26), (38, 0.22, 0.062, 0.28)):
            a = math.radians(ang_deg)
            L.curved_blade(
                body,
                (math.sin(a) * 0.048, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.56),
                (math.sin(a) * 0.125, head_c[1] + 0.02 + y_back * 0.52, head_c[2] + head_r[2] * 0.68 + h_s * 0.58),
                (math.sin(a) * 0.195, head_c[1] + 0.02 + y_back, head_c[2] + head_r[2] * 0.72 + h_s),
                w_c,
                w_c * 1.25,
                0.028,
                "sea_blue",
                "sea_dk",
                up_hint=Vector((0.0, -1.0, 0.25)),
            )

    # Fierce S-curved dragon-seahorse torso + tightly coiled spiked spiral tail
    # with flush integrated segmented cream belly armor facets wrapping the front curve
    ctrl = [
        (0.0, -0.07, head_c[2] - 0.09),
        (0.0, -0.10, 0.48),
        (0.0, -0.05, 0.31),
        (0.0, 0.09, 0.16),
        (0.0, 0.26, 0.12),
        (0.0, 0.39, 0.20),
        (0.0, 0.37, 0.32),
        (0.0, 0.26, 0.34),
        (0.0, 0.21, 0.24),
        (0.0, 0.27, 0.19),
    ]
    rads = [0.104, 0.158, 0.168, 0.124, 0.086, 0.064, 0.046, 0.034, 0.024, 0.016]

    def _seadra_belly_pal(k: int, i: int, _c_mid, _p_mid) -> str:
        if 4 <= k <= 19:
            front_i = {5, 6, 7, 8, 9, 10} if 5 <= k <= 15 else {6, 7, 8, 9}
            if i in front_i:
                return "sea_cream_rib" if k in (7, 11, 15, 18) else "sea_cream"
        return "sea_blue"

    with L.mat_slot(body, "matte"):
        pts, _ = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=16,
            samples=5,
            tag_fn=lambda t: "tail" if t > 0.52 else "body",
            cap_start="sea_blue",
            cap_end="sea_blue",
            pal_pos_fn=_seadra_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.52)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.28, b_a="Body", b_b="Tail")

        # Spikes along outer ridge of coiled tail (past seam)
        body.tag = "tail"
        for sp_base, sp_tip in (
            ((0.0, 0.38, 0.17), (0.0, 0.47, 0.15)),
            ((0.0, 0.39, 0.29), (0.0, 0.47, 0.34)),
            ((0.0, 0.29, 0.35), (0.0, 0.31, 0.43)),
        ):
            body.cone(sp_base, sp_tip, 0.024, "sea_dk", segs=6)

        # Bold swept cream-ribbed spiked dorsal wing-fins seated solidly into back
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            f_root = [(0.042 * side, 0.00 + 0.024 * i, 0.54 - 0.056 * i) for i in range(4)]
            f_tip = [(0.42 * side, 0.34 + 0.04 * i, 0.72 - 0.14 * i) for i in range(4)]
            L.b5b_ribbon_fin(
                body,
                f_root,
                f_tip,
                Vector((0.0, 0.82, 0.56)),
                0.024,
                lambda r, _j: "sea_cream_lt" if r >= 1 else "sea_blue",
                "sea_dk",
                rows=5,
                wave=0.018,
                scallop=0.22,
                rise=0.0,
            )
            for r_pt, t_pt in zip(f_root, f_tip):
                end_pt = Vector(r_pt).lerp(Vector(t_pt), 0.94)
                body.limb([(r_pt, 0.020, 0.020), (end_pt, 0.006, 0.006)], "sea_dk", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.09)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.09), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.36, 0.21)),
        ("Arm.L", "Body", (0.04, 0.05, 0.44), (0.34, 0.30, 0.50)),
        ("Arm.R", "Body", (-0.04, 0.05, 0.44), (-0.34, 0.30, 0.50)),
        ("Leg.L", "Root", (0.10, 0.0, 0.20), (0.10, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.20), (-0.10, 0.0, 0.04)),
    ]
    L.finish_late_creature(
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
# 24. #122 Mr. Mime (v31 plump clown torso + oversized ball joints + 5-finger mime gloves)
# --------------------------------------------------------------------------------------
def build_mrmime_overhaul(spec: dict):
    head_c = (0.0, -0.05, 0.84)
    head_r = (0.154, 0.144, 0.134)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "mime_skin": "#f7d4df",
            "mime_white": "#f8f9fc",
            "mime_magenta": "#e24878",
            "mime_pink_ball": "#ec5c8a",
            "mime_blue": "#264882",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="mime_skin",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=12,
        sculpt_rings=8,
    )

    # Twin curving cobalt-blue jester hair-horns + pink cheek circles
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            horn_pts = [
                Vector((0.095 * side, head_c[1] + 0.010, head_c[2] + 0.045)),
                Vector((0.195 * side, head_c[1] + 0.018, head_c[2] + 0.115)),
                Vector((0.295 * side, head_c[1] + 0.024, head_c[2] + 0.185)),
                Vector((0.385 * side, head_c[1] + 0.028, head_c[2] + 0.215)),
                Vector((0.440 * side, head_c[1] + 0.030, head_c[2] + 0.175)),
            ]
            L.catmull_tube(
                body,
                horn_pts,
                [(0.068, 0.062), (0.084, 0.072), (0.076, 0.064), (0.048, 0.042), (0.016, 0.014)],
                segs=8,
                samples=2,
                pal_fn="mime_blue",
                cap_start="mime_blue",
                cap_end="mime_blue",
            )
            lobe_pts = [
                Vector((0.145 * side, head_c[1] + 0.012, head_c[2] + 0.055)),
                Vector((0.250 * side, head_c[1] + 0.018, head_c[2] + 0.082)),
                Vector((0.330 * side, head_c[1] + 0.022, head_c[2] + 0.058)),
            ]
            L.catmull_tube(
                body,
                lobe_pts,
                [(0.052, 0.048), (0.046, 0.042), (0.016, 0.014)],
                segs=7,
                samples=2,
                pal_fn="mime_blue",
                cap_start="mime_blue",
                cap_end="mime_blue",
            )
            body.sphere((0.120 * side, head_c[1] - 0.074, head_c[2] - 0.022), 0.035, 0.024, 0.035, "mime_pink_ball", segs=8, rings=5)

    # Plump rounded white-cream clown torso (closed=True, 14 segs x 8 rings) + bold magenta belly spot
    body.tag = "body"
    hip_z, top_z = 0.32, 0.67
    segs = 14
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.170, 0.160, 0.170),
            (hip_z + 0.04, 0.00, 0.235, 0.220, 0.225),
            (hip_z + 0.11, -0.01, 0.272, 0.252, 0.256),
            (hip_z + 0.18, -0.01, 0.276, 0.256, 0.260),
            (hip_z + 0.25, -0.02, 0.235, 0.218, 0.224),
            (hip_z + 0.31, -0.03, 0.162, 0.150, 0.156),
            (top_z, -0.04, 0.095, 0.090, 0.095),
        ],
        pf=0.94,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, segs) for z in torso.z], lambda _k, _i: "mime_white", closed=True, cap_start="mime_white", cap_end="mime_white")
        L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.090, 0.085, head_c, (1, 1, 1), "mime_skin", head_r=head_r)

    with L.mat_slot(body, "gloss"):
        body.sphere((0.0, -0.238, hip_z + 0.168), 0.102, 0.044, 0.112, "mime_magenta", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.230 * side, 0.0, 0.60), 0.112, 0.108, 0.108, "mime_pink_ball", segs=12, rings=7)
            body.sphere((0.158 * side, 0.0, hip_z + 0.01), 0.106, 0.102, 0.102, "mime_pink_ball", segs=10, rings=6)

    # Slender legs + oversized pink knee joints + dark-blue curled-tip elf shoes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.172 * side
        with L.mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.158 * side, 0.0, hip_z), 0.048, 0.048),
                    ((lx * 1.10, -0.04, 0.19), 0.042, 0.042),
                    ((lx, 0.0, 0.052), 0.042, 0.042),
                ],
                "mime_skin",
                segs=8,
            )
            body.sphere((lx, -0.056, 0.048), 0.068, 0.112, 0.048, "mime_blue", segs=10, rings=6)
            curl_pts = [
                Vector((lx, -0.125, 0.046)),
                Vector((lx, -0.190, 0.070)),
                Vector((lx, -0.208, 0.122)),
                Vector((lx, -0.172, 0.148)),
            ]
            L.catmull_tube(
                body,
                curl_pts,
                [(0.042, 0.040), (0.032, 0.030), (0.023, 0.022), (0.016, 0.016)],
                segs=7,
                samples=2,
                pal_fn="mime_blue",
                cap_start="mime_blue",
                cap_end="mime_blue",
            )
            body.sphere((lx, -0.172, 0.148), 0.022, 0.022, 0.022, "mime_blue", segs=7, rings=4)
        with L.mat_slot(body, "gloss"):
            body.sphere((lx * 1.10, -0.046, 0.19), 0.064, 0.064, 0.062, "mime_pink_ball", segs=10, rings=6)

    # Slender arms + large expressive white 5-fingered mime gloves in classic invisible-wall stance
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.230 * side, 0.0, 0.60))
        el = Vector((0.375 * side, -0.06, 0.54))
        wr = Vector((0.365 * side, -0.25, 0.67))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.046, 0.046), (0.042, 0.042), (0.044, 0.044)],
                segs=8,
                samples=2,
                pal_fn="mime_skin",
                cap_start="mime_skin",
                cap_end="mime_white",
            )
            palm_c = wr + Vector((0.0, -0.022, 0.016))
            body.sphere(wr, 0.052, 0.046, 0.052, "mime_white", segs=8, rings=5)
            body.sphere(palm_c, 0.074, 0.036, 0.074, "mime_white", segs=10, rings=6)
            # Thumb
            th_p0 = palm_c + Vector((-0.050 * side, -0.004, 0.016))
            th_p1 = palm_c + Vector((-0.095 * side, -0.012, 0.060))
            body.limb([(th_p0, 0.022, 0.020), (th_p1, 0.018, 0.018)], "mime_white", segs=6, cap_start="mime_white", cap_end="mime_white")
            body.sphere(th_p1, 0.021, 0.019, 0.021, "mime_white", segs=6, rings=4)
            # 4 spread white fingers
            for f_ang in (-0.50, -0.17, 0.17, 0.50):
                fx = math.sin(f_ang) * 0.066 + 0.008 * side
                fz = math.cos(f_ang) * 0.066
                f_p0 = palm_c + Vector((fx * 0.62, -0.004, fz * 0.62))
                f_p1 = palm_c + Vector((fx * 1.46, -0.012, fz * 1.46))
                body.limb([(f_p0, 0.020, 0.018), (f_p1, 0.017, 0.017)], "mime_white", segs=6, cap_start="mime_white", cap_end="mime_white")
                body.sphere(f_p1, 0.019, 0.017, 0.019, "mime_white", segs=6, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.04, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.38), (0.0, 0.30, 0.38)),
        ("Arm.L", "Body", (0.230, 0.0, 0.60), (0.365, -0.25, 0.67)),
        ("Arm.R", "Body", (-0.230, 0.0, 0.60), (-0.365, -0.25, 0.67)),
        ("Leg.L", "Root", (0.158, 0.0, hip_z), (0.172, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.158, 0.0, hip_z), (-0.172, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


OVERHAUL_A_BUILDERS: dict[str, callable] = {
    "magnemitejoe": build_magnemite_overhaul,
    "farfetchdjoe": build_farfetchd_overhaul,
    "doduojoe": build_doduo_family_overhaul,
    "dodriojoe": build_doduo_family_overhaul,
    "seeljoe": build_seal_overhaul,
    "dewgongjoe": build_seal_overhaul,
    "shellderjoe": build_bivalve_overhaul,
    "cloysterjoe": build_bivalve_overhaul,
    "haunterjoe": build_haunter_overhaul,
    "krabbyjoe": build_crab_overhaul,
    "kinglerjoe": build_crab_overhaul,
    "exeggcutejoe": build_exeggcute_overhaul,
    "exeggutorjoe": build_exeggutor_overhaul,
    "cubonejoe": build_cubone_family_overhaul,
    "marowakjoe": build_cubone_family_overhaul,
    "hitmonleejoe": build_hitmonlee_overhaul,
    "hitmonchanjoe": build_hitmonchan_overhaul,
    "koffingjoe": build_koffing_overhaul,
    "weezingjoe": build_koffing_family_overhaul,
    "rhyhornjoe": build_rhyhorn_overhaul,
    "chanseyjoe": build_chansey_overhaul,
    "tangelajoe": build_tangela_overhaul,
    "kangaskhanjoe": build_kangaskhan_overhaul,
    "horseajoe": build_horsea_overhaul,
    "seadrajoe": build_seadra_overhaul,
    "staryujoe": build_starfish_overhaul,
    "starmiejoe": build_starfish_overhaul,
    "mrmimejoe": build_mrmime_overhaul,
}
