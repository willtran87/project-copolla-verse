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
    head_c = (0.0, -0.055, 0.88 if is_maro else 0.67)
    head_r = (0.158, 0.158, 0.152) if is_maro else (0.180, 0.174, 0.158)
    # Note: spec["palette"] overrides pal_extra keys of the same name ("main", "dark", "hi", "horn", "skull"),
    # so all extra accents use distinct key names here.
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f2e2b8",
            "skull_iv": "#f4ede0",
            "skull_mid": "#e2d6c1",
            "skull_sh": "#c4b69d",
            "claw": "#fbf8ef",
            "crack": "#4a3f34",
            "club_grip": "#dfd4bf",
            "brown_dk": "#7b4e26" if is_maro else "#8d5d31",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="skull_iv",
        sculpt_rim="skull_mid",
        sculpt_scale=(0.74, 0.72),
        sculpt_segs=20,
        sculpt_rings=12,
        sculpt_rim_width=0.014,
        sculpt_protrude=0.010,
    )

    def _sculpt_bone_club(grip: Vector, club_dir: Vector, club_len: float, r_shaft: float, r_knob: float):
        """Sculpt a crisp faceted double-knobbled Gen-1 ivory bone club centered at `grip`."""
        axis = club_dir.normalized()
        u_ax, v_ax = core.ortho_frame(axis, Vector((0.0, 1.0, 0.0)))
        stations = [
            (-0.28 * club_len, r_shaft * 1.46, "skull_mid"),
            (-0.20 * club_len, r_shaft * 1.12, "skull_iv"),
            (-0.07 * club_len, r_shaft * 0.92, "club_grip"),
            (0.07 * club_len, r_shaft * 0.92, "club_grip"),
            (0.24 * club_len, r_shaft * 1.04, "skull_iv"),
            (0.48 * club_len, r_shaft * 1.24, "skull_iv"),
            (0.68 * club_len, r_shaft * 1.62, "skull_iv"),
            (0.76 * club_len, r_shaft * 1.42, "skull_mid"),
        ]
        rings = [core.axis_ring(grip + axis * d, u_ax, v_ax, rad, rad * 0.92, 12) for d, rad, _ in stations]
        body.loft(
            rings,
            lambda k, _i: stations[min(k + 1, len(stations) - 1)][2],
            cap_start="skull_sh",
            cap_end="skull_iv",
        )
        for d_end, rad, sep_f, p_col in (
            (-0.30 * club_len, r_knob * 0.76, 0.56, "skull_mid"),
            (0.76 * club_len, r_knob, 0.62, "skull_iv"),
        ):
            c_end = grip + axis * d_end
            for sgn_k in (-1.0, 1.0):
                k_pos = c_end + u_ax * (sgn_k * rad * sep_f)
                body.sphere(k_pos, rad, rad * 0.92, rad, p_col, segs=12, rings=7)
            body.sphere(c_end - axis * (rad * 0.16), rad * 0.72, rad * 0.72, rad * 0.72, "skull_mid", segs=10, rings=5)

    # ------------------------------------------------------------------
    # 1. Unified Sculpted Ivory Dinosaur Skull Helmet (brow visor, cheek notches, swept horns)
    # ------------------------------------------------------------------
    body.tag = "head"
    hx, hy, hz = head_c
    rx, ry, rz = head_r
    with L.mat_slot(body, "matte"):
        # (a) Seamless sculpted skull back, zygomatic cheek arches & cheek-bone notches hugging the head
        # Integrated tightly with sculpt_main="skull_iv" so there is ZERO earmuff bulge or horizontal seam!
        skull_back = core.Sec(
            [
                (hz - rz * 0.76, hy + 0.045, rx * 0.72, ry * 0.42, ry * 0.84),
                (hz - rz * 0.42, hy + 0.042, rx * 0.94, ry * 0.56, ry * 1.02),
                (hz - rz * 0.12, hy + 0.036, rx * 1.02, ry * 0.66, ry * 1.12),
                (hz + rz * 0.22, hy + 0.030, rx * 1.00, ry * 0.76, ry * 1.14),
                (hz + rz * 0.54, hy + 0.025, rx * 0.96, ry * 0.86, ry * 1.12),
                (hz + rz * 0.82, hy + 0.024, rx * 0.80, ry * 0.76, ry * 0.98),
                (hz + rz * 1.06, hy + 0.032, rx * 0.48, ry * 0.48, ry * 0.64),
                (hz + rz * 1.18, hy + 0.038, rx * 0.20, ry * 0.22, ry * 0.28),
            ],
            pf=0.90,
            pb=1.0,
        )
        sb_vr = body.loft(
            [skull_back.ring(z, 22) for z in skull_back.z],
            lambda k, _i: "skull_sh" if k == 0 else ("skull_mid" if k == 1 else "skull_iv"),
            cap_start="skull_sh",
        )
        body.fan(sb_vr[-1], Vector((hx, hy + 0.038, hz + rz * 1.22)), "skull_iv", closed=True)

        # (b) Forward-projecting sculpted dinosaur nasal ridge brow visor above Joe's eyes (z >= hz + 0.58*rz)
        brow_ext = 0.068 if is_maro else 0.056
        visor_rings = []
        for fz, w_f, fwd_d, h_off in (
            (0.46, 0.72, 0.015, 0.000),
            (0.62, 0.82, brow_ext * 1.00, -0.006),
            (0.76, 0.70, brow_ext * 0.76, 0.000),
            (0.94, 0.46, brow_ext * 0.28, 0.004),
        ):
            ring = []
            for i in range(16):
                th = -math.pi * 0.5 + 2.0 * math.pi * i / 16.0
                ct, st = math.cos(th), math.sin(th)
                front_w = max(0.0, -st) ** 1.4
                nasal_pinch = 1.0 - 0.14 * (front_w ** 2)
                px = hx + rx * w_f * ct * nasal_pinch
                py = hy + ry * w_f * st - fwd_d * front_w
                pz = hz + rz * fz + h_off * (front_w ** 2)
                ring.append(Vector((px, py, pz)))
            visor_rings.append(ring)
        v_vr = body.loft(
            visor_rings,
            lambda k, _i: "skull_mid" if k == 0 else "skull_iv",
            closed=True,
            cap_start="skull_sh",
        )
        body.fan(v_vr[-1], Vector((hx, hy - ry * 0.22, hz + rz * 1.02)), "skull_iv", closed=True)

        # (c) Sculpted zygomatic cheek-bone arches, tiny cheek-bone notches, nostrils & horns
        for side in (1, -1):
            # Subtle cheek-bone arch framing Joe's cheek with a crisp lower cheek-bone notch
            L.catmull_tube(
                body,
                [
                    (0.0, hy - ry * 0.84 - brow_ext * 0.72, hz + rz * 0.64),
                    (0.072 * side, hy - ry * 0.84 - brow_ext * 0.34, hz + rz * 0.70),
                    (0.130 * side, hy - ry * 0.44, hz + rz * 0.54),
                    (rx * 0.90 * side, hy + 0.01, hz + rz * 0.12),
                    (rx * 0.84 * side, hy - ry * 0.28, hz - rz * 0.28),
                ],
                [(0.020, 0.018), (0.024, 0.020), (0.024, 0.020), (0.024, 0.020), (0.018, 0.016)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "skull_mid" if k >= 6 else "skull_iv",
                cap_start="skull_iv",
                cap_end="skull_mid",
            )
            # Tiny cheek-bone notch spur along lower cheek edge (carves crisp Gen-1 skull notch!)
            body.cone(
                (rx * 0.76 * side, hy - ry * 0.46, hz - rz * 0.46),
                (rx * 0.94 * side, hy - ry * 0.16, hz - rz * 0.54),
                (0.028, 0.022),
                "skull_mid",
                segs=6,
                r_tip=0.010,
            )
            # Subtle sculpted nasal nostril dimple on front bevel of overhanging nasal bridge
            body.sphere(
                (0.030 * side, hy - ry * 0.80 - brow_ext * 0.88, hz + rz * 0.67),
                0.012,
                0.009,
                0.009,
                "crack",
                segs=6,
                rings=4,
            )

            # Bold swept-back twin dinosaur skull horns — deeply rooted inside upper-rear cranium (base_out = 0.000m!)
            if is_maro:
                horn_pts = [
                    (0.056 * side, hy + 0.02, hz + rz * 0.58),
                    (0.124 * side, hy + 0.14, hz + rz * 0.96),
                    (0.210 * side, hy + 0.30, hz + rz * 1.34),
                    (0.285 * side, hy + 0.46, hz + rz * 1.66),
                ]
                horn_rads = [(0.082, 0.072), (0.054, 0.046), (0.028, 0.024), (0.005, 0.005)]
                L.catmull_tube(
                    body,
                    horn_pts,
                    horn_rads,
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, _i: "skull_iv" if k <= 3 else "skull_mid",
                    cap_start="skull_iv",
                    cap_end="skull_mid",
                )
                # Fierce jagged cheek-bone flares along jawline
                body.cone(
                    (rx * 0.68 * side, hy + 0.02, hz - rz * 0.08),
                    (rx * 1.34 * side, hy + 0.22, hz + rz * 0.04),
                    (0.042, 0.032),
                    "skull_iv",
                    segs=6,
                    r_tip=0.005,
                )
                body.cone(
                    (rx * 0.66 * side, hy + 0.03, hz - rz * 0.34),
                    (rx * 1.18 * side, hy + 0.20, hz - rz * 0.24),
                    (0.034, 0.026),
                    "skull_mid",
                    segs=6,
                    r_tip=0.005,
                )
            else:
                # Iconic chunky angular triangular Gen-1 Cubone skull horns
                horn_pts = [
                    (0.060 * side, hy + 0.02, hz + rz * 0.56),
                    (0.132 * side, hy + 0.12, hz + rz * 0.98),
                    (0.198 * side, hy + 0.23, hz + rz * 1.40),
                ]
                horn_rads = [(0.086, 0.076), (0.048, 0.042), (0.007, 0.007)]
                L.catmull_tube(
                    body,
                    horn_pts,
                    horn_rads,
                    segs=8,
                    samples=2,
                    pal_fn="skull_iv",
                    cap_start="skull_iv",
                    cap_end="skull_mid",
                )

        if is_maro:
            # Sleek sculpted sagittal nasal-to-crown ridge along Marowak's skull
            L.catmull_tube(
                body,
                [
                    (0.0, hy - ry * 0.80 - brow_ext * 0.84, hz + rz * 0.68),
                    (0.0, hy - ry * 0.50, hz + rz * 1.00),
                    (0.0, hy + 0.08, hz + rz * 1.22),
                ],
                [(0.024, 0.020), (0.026, 0.024), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="skull_iv",
                cap_start="skull_iv",
                cap_end="skull_mid",
            )
        else:
            # Crisp signature Gen-1 Cubone zig-zag forehead skull crack clearly visible on front-right brow!
            crack_segs = [
                ((0.044, hy - ry * 0.72 - brow_ext * 0.35, hz + rz * 0.72), (0.016, hy - ry * 0.64, hz + rz * 0.88)),
                ((0.016, hy - ry * 0.64, hz + rz * 0.88), (0.048, hy - ry * 0.48, hz + rz * 1.00)),
                ((0.048, hy - ry * 0.48, hz + rz * 1.00), (0.024, hy - ry * 0.24, hz + rz * 1.12)),
            ]
            for c_a, c_b in crack_segs:
                body.cone(c_a, c_b, (0.009, 0.008), "crack", segs=5, r_tip=0.007)

    # ------------------------------------------------------------------
    # 2. Contoured Dinosaur Body, Symmetric Oval Cream Belly & Dorsal Spikes
    # ------------------------------------------------------------------
    body.tag = "body"
    hip_z = 0.26 if is_maro else 0.18
    top_z = 0.74 if is_maro else 0.52
    r_b = 0.224 if is_maro else 0.244
    if is_maro:
        b_sec = core.Sec(
            [
                (hip_z - 0.05, 0.03, r_b * 0.84, r_b * 0.76, r_b * 0.86),
                (hip_z + 0.06, 0.01, r_b * 1.08, r_b * 1.00, r_b * 1.06),
                (hip_z + 0.18, -0.01, r_b * 1.00, r_b * 0.92, r_b * 0.96),
                (hip_z + 0.30, -0.02, r_b * 0.98, r_b * 0.90, r_b * 0.94),
                (top_z - 0.09, -0.03, r_b * 0.94, r_b * 0.84, r_b * 0.88),
                (top_z - 0.03, -0.045, r_b * 0.76, r_b * 0.68, r_b * 0.74),
                (top_z + 0.01, -0.055, r_b * 0.54, r_b * 0.50, r_b * 0.54),
            ],
            pf=0.90,
            pb=1.0,
        )
        belly_hw = (2, 3, 4, 4, 3, 2)
    else:
        b_sec = core.Sec(
            [
                (hip_z - 0.05, 0.03, r_b * 0.86, r_b * 0.80, r_b * 0.88),
                (hip_z + 0.05, 0.00, r_b * 1.20, r_b * 1.14, r_b * 1.14),
                (hip_z + 0.13, -0.01, r_b * 1.16, r_b * 1.08, r_b * 1.10),
                (hip_z + 0.21, -0.02, r_b * 1.02, r_b * 0.94, r_b * 0.96),
                (top_z - 0.07, -0.03, r_b * 0.88, r_b * 0.82, r_b * 0.86),
                (top_z - 0.02, -0.045, r_b * 0.74, r_b * 0.68, r_b * 0.72),
                (top_z + 0.01, -0.055, r_b * 0.56, r_b * 0.52, r_b * 0.56),
            ],
            pf=0.90,
            pb=1.0,
        )
        belly_hw = (2, 4, 4, 3, 2, 1)

    segs = 26
    belly_sets = [core.ring_front_set(segs, hw) for hw in belly_hw]

    def cub_pal(k: int, i: int) -> str:
        if 0 <= k < len(belly_sets) and i in belly_sets[k]:
            return "belly"
        return "main"

    body.loft([b_sec.ring(z, segs) for z in b_sec.z], cub_pal, cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.01), 0.132, 0.118, head_c, (1, 1, 1), "main", pal_front="main", head_r=head_r)

    spike_zs = (0.31, 0.42, 0.53, 0.63) if is_maro else (0.28, 0.38)
    for idx_s, dz_b in enumerate(spike_zs):
        y_base = b_sec.col(dz_b, 0) + b_sec.col(dz_b, 3) * 0.72
        sp_len = (0.155 if idx_s in (1, 2) else 0.120) if is_maro else 0.115
        body.cone(
            (0.0, y_base, dz_b),
            (0.0, y_base + sp_len, dz_b + 0.042),
            (0.046, 0.038),
            "brown_dk",
            segs=6,
            r_tip=0.005,
        )

    # ------------------------------------------------------------------
    # 3. Muscular Swept Dinosaur Tail (parented to Body via Tail bone)
    # ------------------------------------------------------------------
    body.tag = "tail"
    tail_len = 0.78 if is_maro else 0.58
    L.catmull_tube(
        body,
        [
            (0.0, 0.10, hip_z + 0.04),
            (0.0, 0.32, hip_z - 0.01),
            (0.0, 0.52, hip_z + 0.06),
            (0.0, tail_len, hip_z + 0.23),
        ],
        [(0.132, 0.124), (0.092, 0.088), (0.054, 0.052), (0.012, 0.012)],
        segs=16,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    # ------------------------------------------------------------------
    # 4. Warrior Arms (bent naturally forward), Claws & Sculpted Double-Knobbled Bone Club
    # ------------------------------------------------------------------
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.74 * side, -0.02, top_z - 0.09))
        if side == -1:
            el = Vector(((r_b + 0.04) * side, -0.14, top_z - 0.13))
            hd = Vector(((r_b + 0.03) * side, -0.28, top_z - (0.04 if is_maro else 0.09)))
        else:
            el = Vector(((r_b + 0.04) * side, -0.13, top_z - 0.14))
            hd = Vector(((r_b + 0.02) * side, -0.25, top_z - 0.16))
        body.sphere(sh, 0.082, 0.078, 0.076, "main", segs=12, rings=6)
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.074, 0.070), (0.060, 0.058), (0.054, 0.052)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        if side == 1:
            body.sphere(hd, 0.056, 0.058, 0.052, "main", segs=10, rings=5)
            for c_off in (-0.022, 0.0, 0.022):
                cb = hd + Vector((c_off, -0.026, -0.008))
                ct = cb + Vector((0.008 * side, -0.054, -0.012))
                body.cone(cb, ct, (0.016, 0.005), "claw", segs=5)
        else:
            grip_pt = hd + Vector((-0.020, -0.022, 0.010))
            club_dir = Vector((-0.16, -0.36, 1.0)) if is_maro else Vector((-0.14, -0.32, 1.0))
            club_len = 0.62 if is_maro else 0.44
            _sculpt_bone_club(
                grip_pt,
                club_dir,
                club_len,
                r_shaft=0.040 if is_maro else 0.034,
                r_knob=0.068 if is_maro else 0.056,
            )
            body.sphere(hd + Vector((-0.006, 0.006, 0.0)), 0.058, 0.056, 0.052, "main", segs=10, rings=6)
            for c_dz in (-0.022, 0.0, 0.022):
                cb = hd + Vector((-0.016, -0.036, c_dz))
                ct = grip_pt + Vector((-0.032, -0.024, c_dz * 0.9))
                body.cone(cb, ct, (0.015, 0.006), "claw", segs=5)

    # ------------------------------------------------------------------
    # 5. Sturdy Crouched Dinosaur Thighs & Clawed Feet
    # ------------------------------------------------------------------
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip_x = 0.166 if is_maro else 0.156
        body.sphere((hip_x * 0.84 * side, 0.01, hip_z + 0.04), 0.106, 0.112, 0.096, "main", segs=12, rings=6)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z + 0.04,
            0.106 if is_maro else 0.098,
            0.072,
            "main",
            pal_foot="main",
            pal_claw="claw",
            claw_count=3,
            foot_size=(0.136, 0.205, 0.068),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z + 0.08)),
        ("Body", "Root", (0.0, 0.0, hip_z + 0.08), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), head_c),
        ("Tail", "Body", (0.0, 0.10, hip_z + 0.04), (0.0, tail_len * 0.9, hip_z + 0.23)),
        ("Arm.L", "Body", (r_b * 0.74, -0.02, top_z - 0.09), (r_b + 0.02, -0.25, top_z - 0.16)),
        ("Arm.R", "Body", (-r_b * 0.74, -0.02, top_z - 0.09), (-r_b - 0.03, -0.28, top_z - (0.04 if is_maro else 0.09))),
        ("Leg.L", "Root", (0.16, 0.0, hip_z + 0.02), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, hip_z + 0.02), (-0.16, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 10. #106 Hitmonlee (coiled spring-segment limbs + kick stance) & #107 Hitmonchan (pleated tunic + gloves)
# --------------------------------------------------------------------------------------
def build_hitmonlee_overhaul(spec: dict):
    """Gen-1 Hitmonlee (#106) harmonized with hitmonchanjoe: sleek warm-brown almond torso,
    fierce overhanging angled brow ridge cleanly framing Joe's face, bold golden-tan
    spring-coil rib wraps around muscular elongated kicking legs & arms, clenched bandaged
    fists, and dynamic martial-arts stance with 3-clawed armored feet grounded on Z=0."""
    head_c = (0.0, -0.038, 0.785)
    head_r = (0.168, 0.156, 0.172)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tan_sh": "#9e6d4a",
            "brow": "#6d4226",
            "coil_band": "#dfc088",
            "coil_hi": "#ead09e",
            "coil_groove": "#8f6544",
            "cuff_cream": "#f6eedc",
            "claw": "#faf6ec",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=head_r,
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.020,
    )

    def _coil_limb(
        ctrl: list[Vector],
        r_core0: float,
        r_core1: float,
        r_rib0: float,
        r_rib1: float,
        n_ribs: int,
        segs: int = 14,
        start_u: float = 0.08,
        end_u: float = 0.94,
        mirror_x: bool = False,
    ):
        """Build a continuous watertight muscular martial-arts limb wrapped in bold golden-tan flat-shaded coil rings."""
        pts = core.catmull([Vector(p) for p in ctrl], samples=max(6, n_ribs * 2))
        if len(pts) < 2:
            return

        def _muscle_env(u: float) -> float:
            return 1.0 + 0.16 * math.sin(math.pi * min(1.0, u * 1.15)) - 0.14 * math.exp(-((u - 0.48) / 0.14) ** 2)

        stations: list[tuple[float, float, str]] = [(0.0, r_core0 * 1.06, "tan_sh")]
        if start_u > 0.02:
            stations.append((start_u * 0.5, r_core0 * 1.02, "main"))
        for i in range(n_ribs):
            u0 = start_u + (end_u - start_u) * (i / n_ribs)
            u1 = start_u + (end_u - start_u) * ((i + 1) / n_ribs)
            um = 0.5 * (u0 + u1)
            env = _muscle_env(um)
            rc = (r_core0 + (r_core1 - r_core0) * um) * env
            rr = (r_rib0 + (r_rib1 - r_rib0) * um) * env
            rb = rc + (rr - rc) * 0.72
            stations.append((u0, rc * 0.84, "coil_groove"))
            stations.append((u0 + (u1 - u0) * 0.22, rb, "coil_band"))
            stations.append((um, rr, "coil_hi"))
            stations.append((u0 + (u1 - u0) * 0.78, rb, "coil_band"))
        stations.append((end_u, r_core1 * 0.88, "coil_groove"))
        stations.append((1.0, r_core1 * 0.86, "cuff_cream"))

        rings = []
        ring_pals = []
        prev_u = None
        for u, rad, pcol in stations:
            fidx = max(0.0, min(1.0, u)) * (len(pts) - 1)
            idx0 = min(len(pts) - 2, int(fidx))
            frac = fidx - idx0
            p = pts[idx0] * (1.0 - frac) + pts[idx0 + 1] * frac
            tan = (pts[idx0 + 1] - pts[idx0]).normalized()
            if prev_u is None:
                u_v, v_v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            else:
                u_v = prev_u - tan * prev_u.dot(tan)
                if u_v.length < 1e-4:
                    u_v, v_v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
                else:
                    u_v.normalize()
                    v_v = tan.cross(u_v).normalized()
            prev_u = u_v
            ring = core.axis_ring(p, u_v, v_v, rad, rad * 0.96, segs)
            if mirror_x:
                ring = [Vector((-q.x, q.y, q.z)) for q in ring][::-1]
            rings.append(ring)
            ring_pals.append(pcol)

        body.loft(
            rings,
            lambda k, _i: ring_pals[min(k + 1, len(ring_pals) - 1)],
            closed=True,
            cap_start="tan_sh",
            cap_end="cuff_cream",
        )

    def _bandage_cuff(center: Vector, axis_dir: Vector, r_cuff: float, length: float = 0.044):
        """Crisp faceted cream bandage wrap collar around distal wrist or ankle."""
        ax = axis_dir.normalized()
        u_v, v_v = core.ortho_frame(ax, Vector((0.0, 0.0, 1.0)))
        stations = [
            (-0.55 * length, r_cuff * 0.78, "coil_groove"),
            (-0.34 * length, r_cuff * 1.08, "cuff_cream"),
            (0.0, r_cuff * 1.15, "cuff_cream"),
            (0.36 * length, r_cuff * 1.06, "cuff_cream"),
            (0.55 * length, r_cuff * 0.76, "tan_sh"),
        ]
        rings = [core.axis_ring(center + ax * d, u_v, v_v, r_s, r_s * 0.96, 12) for d, r_s, _ in stations]
        body.loft(
            rings,
            lambda k, _i: stations[min(k + 1, len(stations) - 1)][2],
            closed=True,
            cap_start="coil_groove",
            cap_end="tan_sh",
        )

    def _clenched_fist(wrist: Vector, forward_dir: Vector, side: int):
        """Sculpt a compact, crisp warm-brown clenched martial-arts fist with wrapped knuckle ridge."""
        f_dir = forward_dir.normalized()
        up_dir = Vector((0.0, 0.0, 1.0))
        out_dir = f_dir.cross(up_dir).normalized() * side
        up_dir = out_dir.cross(f_dir).normalized() * side
        fist_c = wrist + f_dir * 0.048
        body.sphere(wrist, 0.044, 0.042, 0.042, "tan_sh", segs=10, rings=5)
        body.sphere(fist_c, 0.062, 0.064, 0.058, "main", segs=10, rings=6)
        # Curled finger knuckle block + tucked thumb
        knuckle_pts = [
            fist_c - out_dir * 0.038 + f_dir * 0.036 + up_dir * 0.016,
            fist_c + f_dir * 0.048 + up_dir * 0.020,
            fist_c + out_dir * 0.038 + f_dir * 0.036 + up_dir * 0.014,
        ]
        L.catmull_tube(
            body,
            knuckle_pts,
            [(0.026, 0.024), (0.030, 0.028), (0.024, 0.022)],
            segs=8,
            samples=1,
            pal_fn="tan_sh",
            cap_start="tan_sh",
            cap_end="tan_sh",
        )
        th_base = fist_c - out_dir * 0.040 + up_dir * 0.020
        th_tip = fist_c - out_dir * 0.008 + f_dir * 0.040 + up_dir * 0.030
        L.catmull_tube(
            body,
            [th_base, (th_base + th_tip) * 0.5 + up_dir * 0.012, th_tip],
            [(0.020, 0.018), (0.018, 0.016), (0.014, 0.012)],
            segs=7,
            samples=1,
            pal_fn="main",
            cap_start="main",
            cap_end="tan_sh",
        )

    def _armored_foot(ankle: Vector, fwd_dir: Vector, is_kick: bool = False):
        """Sculpt a sleek warm-brown 3-clawed armored martial-arts kicking foot cleanly grounded at Z=0 when standing."""
        f_dir = fwd_dir.normalized()
        lat_dir = f_dir.cross(Vector((0.0, 0.0, 1.0)))
        if lat_dir.length < 1e-4:
            lat_dir = Vector((1.0, 0.0, 0.0))
        else:
            lat_dir.normalize()
        up_dir = lat_dir.cross(f_dir).normalized()
        if up_dir.z < 0 and not is_kick:
            up_dir = -up_dir

        body.sphere(ankle, 0.052, 0.052, 0.046, "tan_sh", segs=10, rings=5)
        foot_z_off = 0.036 if not is_kick else ankle.z
        foot_c = Vector((ankle.x, ankle.y, foot_z_off)) + f_dir * 0.056 if not is_kick else ankle + f_dir * 0.054
        # Dorsal armored plate + grounded sole
        body.sphere(foot_c, 0.078, 0.112, 0.036, "main", segs=12, rings=6)
        body.sphere(foot_c - up_dir * 0.014, 0.072, 0.102, 0.022, "tan_sh", segs=10, rings=4)
        for t_off in (-0.044, 0.0, 0.044):
            toe_root = foot_c + f_dir * 0.064 + lat_dir * t_off - up_dir * 0.008
            toe_tip = toe_root + f_dir * 0.050 + lat_dir * (t_off * 0.18) - up_dir * (0.006 if not is_kick else 0.0)
            if not is_kick:
                toe_tip.z = max(0.016, toe_tip.z)
            L.catmull_tube(
                body,
                [toe_root, toe_tip],
                [(0.022, 0.019), (0.018, 0.016)],
                segs=8,
                samples=1,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            claw_tip = toe_tip + f_dir * 0.054 + lat_dir * (t_off * 0.08) + up_dir * (0.014 if is_kick else -0.008)
            if not is_kick:
                claw_tip.z = max(0.003, claw_tip.z)
            with L.mat_slot(body, "gloss"):
                body.cone(toe_tip - f_dir * 0.008, claw_tip, (0.017, 0.014), "claw", segs=6, r_tip=0.004)

    # ------------------------------------------------------------------
    # 1. Sleek Warm-Brown Almond Torso (athletic waist & tapered crown!)
    # ------------------------------------------------------------------
    body.tag = "body"
    lee_sec = core.Sec(
        [
            (0.34, 0.020, 0.066, 0.062, 0.068),
            (0.38, 0.018, 0.122, 0.110, 0.118),
            (0.47, 0.008, 0.168, 0.146, 0.156),
            (0.58, -0.004, 0.198, 0.166, 0.178),
            (0.69, -0.016, 0.208, 0.170, 0.184),
            (0.79, -0.022, 0.192, 0.158, 0.172),
            (0.89, -0.022, 0.158, 0.132, 0.148),
            (0.955, -0.020, 0.116, 0.100, 0.114),
            (0.995, -0.016, 0.068, 0.060, 0.068),
        ],
        pf=0.92,
        pb=1.0,
    )
    segs = 22
    tor_vr = body.loft(
        [lee_sec.ring(z, segs) for z in lee_sec.z],
        lambda k, _i: "tan_sh" if k <= 1 else "main",
        cap_start="tan_sh",
    )
    body.fan(tor_vr[-1], Vector((0.0, -0.014, 1.015)), "main", closed=True)

    # Athletic shoulder & hip tapers
    for side in (1, -1):
        body.sphere((0.172 * side, -0.008, 0.68), 0.076, 0.072, 0.064, "main", segs=10, rings=6)
        body.sphere((0.192 * side, -0.010, 0.66), 0.056, 0.054, 0.048, "main", segs=10, rings=5)
        body.sphere((0.112 * side, 0.014, 0.43), 0.076, 0.074, 0.070, "tan_sh", segs=10, rings=6)

    # Fierce overhanging angled V-brow ridge cleanly framing Joe's face & wrapping into temples
    brow_rings = []
    n_bu = 11
    for iu in range(n_bu):
        s = -1.0 + 2.0 * iu / (n_bu - 1)  # symmetric [-1, +1]
        bx = 0.136 * s
        taper = max(0.25, 1.0 - 0.65 * (s * s))
        bz_bot = 0.892 + 0.032 * abs(s)
        bz_top = bz_bot + 0.030 * taper
        by_front = -0.176 + 0.072 * (s * s)
        by_back = -0.070 + 0.036 * (s * s)
        brow_rings.append([
            Vector((bx, by_back, bz_bot + 0.006)),
            Vector((bx, by_front, bz_bot)),
            Vector((bx, by_front + 0.010, bz_top)),
            Vector((bx, by_back, bz_top + 0.008)),
        ])
    body.loft(
        brow_rings,
        lambda _k, idx: "brow" if idx in (0, 1) else "main",
        closed=True,
        cap_start="brow",
        cap_end="brow",
    )

    # ------------------------------------------------------------------
    # 2. Bold Golden-Tan Spring-Coil Arms + Cream Bandage Wraps + Clenched Fists
    # ------------------------------------------------------------------
    arm_base_pts = [
        Vector((0.174, -0.008, 0.67)),
        Vector((0.305, -0.112, 0.61)),
        Vector((0.285, -0.275, 0.72)),
    ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        arm_pts = [Vector((p.x * side, p.y, p.z)) for p in arm_base_pts]
        _coil_limb(arm_base_pts, 0.044, 0.036, 0.062, 0.050, n_ribs=7, segs=14, start_u=0.16, end_u=0.94, mirror_x=(side == -1))
        wrist_ax = (arm_pts[-1] - arm_pts[-2]).normalized()
        _bandage_cuff(arm_pts[-1], wrist_ax, r_cuff=0.050, length=0.042)
        _clenched_fist(arm_pts[-1] + wrist_ax * 0.016, Vector((-0.26 * side, -1.0, 0.22)), side=side)

    # ------------------------------------------------------------------
    # 3. Bold Golden-Tan Spring-Coil Muscular Kicking Legs + Bandage Cuffs + Grounded Feet
    # ------------------------------------------------------------------
    body.tag = "leg_l"
    l_pts = [
        Vector((0.112, 0.014, 0.43)),
        Vector((0.145, -0.042, 0.24)),
        Vector((0.138, 0.008, 0.072)),
    ]
    _coil_limb(l_pts, 0.054, 0.044, 0.078, 0.060, n_ribs=8, segs=14, start_u=0.18, end_u=0.94)
    l_ax = (l_pts[-1] - l_pts[-2]).normalized()
    _bandage_cuff(l_pts[-1], l_ax, r_cuff=0.056, length=0.044)
    _armored_foot(l_pts[-1] + l_ax * 0.010, Vector((0.04, -1.0, 0.0)), is_kick=False)

    # Dynamic poised martial-arts high side-kick right leg
    body.tag = "leg_r"
    r_pts = [
        Vector((-0.112, 0.014, 0.43)),
        Vector((-0.270, -0.095, 0.43)),
        Vector((-0.455, -0.235, 0.59)),
    ]
    _coil_limb(r_pts, 0.054, 0.044, 0.078, 0.060, n_ribs=8, segs=14, start_u=0.18, end_u=0.94)
    r_ax = (r_pts[-1] - r_pts[-2]).normalized()
    _bandage_cuff(r_pts[-1], r_ax, r_cuff=0.056, length=0.044)
    _armored_foot(r_pts[-1] + r_ax * 0.010, Vector((-0.64, -0.76, 0.22)), is_kick=True)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.75)),
        ("Head", "Body", (0.0, -0.02, 0.75), (0.0, -0.02, 1.00)),
        ("Tail", "Body", (0.0, 0.16, 0.52), (0.0, 0.32, 0.52)),
        ("Arm.L", "Body", (0.174, -0.008, 0.67), (0.285, -0.275, 0.72)),
        ("Arm.R", "Body", (-0.174, -0.008, 0.67), (-0.285, -0.275, 0.72)),
        ("Leg.L", "Root", (0.112, 0.014, 0.43), (0.138, 0.008, 0.04)),
        ("Leg.R", "Root", (-0.112, 0.014, 0.43), (-0.455, -0.235, 0.59)),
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
# 11. #109 Koffing & #110 Weezing (shared porous mine helpers + twin-headed Weezing)
# --------------------------------------------------------------------------------------
_KOFFING_PAL_EXTRA = {
    "gas_royal": "#8658b2",
    "gas_hi": "#9c70c8",
    "gas_shade": "#58357d",
    "gas_rim": "#ac86d4",
    "gas_pit": "#211234",
    "skull_yel": "#f5efc4",
    "skull_sh": "#d4ca92",
    "fang_wh": "#f8f6eb",
    "fang_sh": "#d6d0bc",
    "smog_deep": "#a8b24c",
    "smog_core": "#ccd466",
    "smog_puff": "#eaee9e",
}


def _koffing_volcano_crater(
    body: core.Part,
    ctr: tuple[float, float, float],
    rad: float,
    dir_v: tuple[float, float, float],
    base_r: float,
    lip_r: float,
    height: float,
):
    """Deeply beveled raised crater-vent nozzle rooted inside a gas-mine sphere with dark hollow rim."""
    d = Vector(dir_v).normalized()
    u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
    c_v = Vector(ctr)
    stations = (
        (rad * 0.70, base_r * 1.54, "gas_royal"),
        (rad * 0.94, base_r * 1.32, "gas_royal"),
        (rad + height * 0.36, base_r * 1.02, "gas_royal"),
        (rad + height * 0.74, base_r * 0.96, "gas_hi"),
        (rad + height * 0.92, lip_r * 1.12, "gas_rim"),
        (rad + height * 1.06, lip_r * 1.02, "gas_rim"),
        (rad + height * 0.98, lip_r * 0.68, "gas_pit"),
        (rad + height * 0.28, lip_r * 0.32, "gas_pit"),
    )
    rings = [core.axis_ring(c_v + d * dist, u, v, r_st, r_st, 14) for dist, r_st, _ in stations]
    pals = [p for _, _, p in stations]
    body.loft(
        rings,
        lambda k, _i: pals[min(k + 1, len(pals) - 1)],
        closed=True,
        cap_start="gas_shade",
        cap_end="gas_pit",
    )


def _koffing_porous_dimple(
    body: core.Part,
    ctr: tuple[float, float, float],
    rad: float,
    dir_v: tuple[float, float, float],
    dimple_r: float,
):
    """Subtle flush recessed porous pockmark dimple in royal-violet skin (soft organic dent)."""
    d = Vector(dir_v).normalized()
    u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
    c_v = Vector(ctr)
    stations = (
        (rad * 0.90, dimple_r * 1.18, "gas_royal"),
        (rad * 0.997, dimple_r * 1.04, "gas_royal"),
        (rad * 0.995, dimple_r * 0.78, "gas_shade"),
        (rad * 0.985, dimple_r * 0.44, "gas_shade"),
        (rad * 0.980, dimple_r * 0.18, "gas_shade"),
    )
    rings = [core.axis_ring(c_v + d * dist, u, v, r_st, r_st, 10) for dist, r_st, _ in stations]
    pals = [p for _, _, p in stations]
    body.loft(
        rings,
        lambda k, _i: pals[min(k + 1, len(pals) - 1)],
        closed=True,
        cap_start="gas_royal",
        cap_end="gas_shade",
    )


def _koffing_chin_fangs(
    body: core.Part,
    ctr: tuple[float, float, float],
    rad: float,
    sc: float,
    elev_deg: float = 26.2,
):
    """Twin cute tiny cheeky white fangs seated cleanly below Joe's chin (zero clipping, clear of skull)."""
    el = math.radians(elev_deg)
    d_chin = Vector((0.0, -math.cos(el), -math.sin(el))).normalized()
    u_ch = Vector((1.0, 0.0, 0.0))
    v_ch = d_chin.cross(u_ch).normalized()  # points up along sphere surface toward chin
    p_ch = Vector(ctr) + d_chin * (rad * 0.992)

    for s in (1, -1):
        # Short crisp faceted white fang nibs peeking forward & gently down from just under chin corners
        p_root = p_ch + u_ch * (0.048 * sc * s) + v_ch * (0.002 * sc) - d_chin * (0.012 * sc)
        p_tip = p_ch + u_ch * (0.044 * sc * s) - v_ch * (0.014 * sc) + d_chin * (0.023 * sc)
        with L.mat_slot(body, "gloss"):
            body.cone(p_root, p_tip, (0.013 * sc, 0.011 * sc), "fang_wh", segs=6)


def _koffing_skull_emblem(body: core.Part, ctr: tuple[float, float, float], rad: float, sc: float):
    """Crisp, prominent, strictly L/R-symmetric cream skull-and-crossbones emblem cleanly below chin."""
    d_sk = Vector((0.0, -0.63, -0.78)).normalized()
    u_sk = Vector((1.0, 0.0, 0.0))
    v_sk = d_sk.cross(u_sk).normalized()
    p_sk = Vector(ctr) + d_sk * (rad * 0.985)

    def sk_pt(lx: float, ly: float, lz: float) -> Vector:
        return p_sk + u_sk * (lx * sc) + v_sk * (ly * sc) + d_sk * (lz * sc)

    # Rounded-faceted skull cranium dome seated deeply into sphere
    dome_rings = [
        [sk_pt(math.cos(2.0 * math.pi * i / 12.0) * rx, 0.020 + math.sin(2.0 * math.pi * i / 12.0) * ry, lz) for i in range(12)]
        for lz, rx, ry in (
            (-0.022, 0.058, 0.045),
            (0.004, 0.056, 0.043),
            (0.019, 0.048, 0.037),
            (0.028, 0.030, 0.023),
        )
    ]
    body.loft(dome_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

    # Crisp lower jaw block with bold front plane
    jaw_rings = [
        [sk_pt(math.cos(2.0 * math.pi * i / 8.0) * rx, -0.016 + math.sin(2.0 * math.pi * i / 8.0) * ry, lz) for i in range(8)]
        for lz, rx, ry in (
            (-0.022, 0.036, 0.022),
            (0.004, 0.035, 0.021),
            (0.018, 0.030, 0.018),
            (0.025, 0.022, 0.013),
        )
    ]
    body.loft(jaw_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

    # Symmetric dark-violet hollow eye sockets + crisp nasal triangle flush on skull face
    for s in (1, -1):
        eye_rings = [
            [sk_pt(0.021 * s + math.cos(2.0 * math.pi * i / 6.0) * rad_e, 0.021 + math.sin(2.0 * math.pi * i / 6.0) * rad_e * 0.90, lz) for i in range(6)]
            for lz, rad_e in ((0.014, 0.0145), (0.030, 0.013))
        ]
        body.loft(eye_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

    nose_rings = [
        [sk_pt(0.0, 0.007, 0.015), sk_pt(-0.009, -0.005, 0.015), sk_pt(0.009, -0.005, 0.015)],
        [sk_pt(0.0, 0.006, 0.029), sk_pt(-0.008, -0.004, 0.029), sk_pt(0.008, -0.004, 0.029)],
    ]
    body.loft(nose_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

    # Bold strictly L/R-symmetric crossed femurs with flared double-condyle bone ends
    for s in (1, -1):
        p0 = sk_pt(-0.076 * s, -0.068, -0.014)
        pm = sk_pt(0.0, -0.039, 0.014)
        p1 = sk_pt(0.076 * s, -0.010, -0.014)
        L.catmull_tube(
            body,
            [p0, pm, p1],
            [(0.015 * sc, 0.013 * sc), (0.013 * sc, 0.011 * sc), (0.015 * sc, 0.013 * sc)],
            segs=8,
            samples=2,
            pal_fn="skull_yel",
            cap_start="skull_sh",
            cap_end="skull_sh",
        )
        for end_x, end_y in ((-0.079 * s, -0.070), (0.079 * s, -0.008)):
            for dx_c, dy_c in ((-0.0075 * s, 0.0075), (0.0075 * s, -0.0075)):
                body.sphere(
                    sk_pt(end_x + dx_c, end_y + dy_c, -0.008),
                    0.0145 * sc,
                    0.0145 * sc,
                    0.0135 * sc,
                    "skull_sh",
                    segs=8,
                    rings=5,
                )


def _koffing_smog_cloud(body: core.Part, anchor: tuple[float, float, float], sc: float, flip_x: int = 1):
    """Build one cohesive billowing toxic yellow-green faceted smog cloud clearly detached from vents."""
    ax, ay, az = anchor
    # Billowy wide-puffing cloud silhouette; every lobe overlaps its neighbors -> 1 connected cluster
    lobes = (
        ((0.00, 0.00, 0.00), 0.056, (1.02, 0.90, 0.92), "smog_deep"),
        ((0.06, 0.02, 0.04), 0.084, (1.06, 0.92, 0.96), "smog_core"),
        ((0.02, 0.05, 0.11), 0.066, (1.02, 0.90, 0.96), "smog_puff"),
        ((0.14, 0.01, 0.07), 0.074, (1.05, 0.92, 0.94), "smog_puff"),
        ((0.10, -0.02, -0.02), 0.052, (1.00, 0.90, 0.92), "smog_deep"),
        ((0.19, 0.03, 0.13), 0.054, (1.02, 0.92, 0.95), "smog_puff"),
        ((0.08, 0.06, 0.15), 0.050, (1.04, 0.90, 0.94), "smog_puff"),
        ((0.23, 0.00, 0.06), 0.044, (1.00, 0.90, 0.92), "smog_core"),
        ((-0.03, 0.02, 0.06), 0.046, (1.00, 0.90, 0.92), "smog_core"),
        ((0.15, 0.04, 0.17), 0.038, (1.00, 0.90, 0.92), "smog_puff"),
    )
    for (ox, oy, oz), r_l, (sx, sy, sz), pcol in lobes:
        pt = (ax + ox * sc * flip_x, ay + oy * sc, az + oz * sc)
        body.sphere(pt, r_l * sc * sx, r_l * sc * sy, r_l * sc * sz, pcol, segs=10, rings=6)


def build_koffing_family_overhaul(spec: dict):
    c_main = (-0.20, -0.06, 0.62)
    r_main = 0.305
    c_sub = (0.37, 0.07, 0.41)
    r_sub = 0.232
    extras = [("head", c_sub, (r_sub * 0.992, r_sub * 0.992, r_sub * 0.992), (0.66, 0.60), None, 0.016)]
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra=_KOFFING_PAL_EXTRA,
        face_mode="flush",
        flush_c=c_main,
        flush_r=(r_main * 0.992, r_main * 0.992, r_main * 0.992),
        flush_scale=(0.64, 0.58),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
        extra_flush_heads=extras,
    )
    L._register_fx("gas", "Body", (0.0, 0.0, 0.54), (0.0, 0.22, 0.66))

    with L.mat_slot(body, "matte"):
        # Primary dominant upper-left 22x13 jewel-faceted royal-purple gas-mine sphere
        body.tag = "body"
        body.sphere(c_main, r_main, r_main, r_main, "gas_royal", segs=22, rings=13)
        for dx, dy, dz, br, lr, vh in (
            (0.00, 0.28, 0.96, 0.068, 0.084, 0.070),
            (-0.76, 0.10, 0.64, 0.072, 0.088, 0.076),
            (-0.94, 0.28, -0.18, 0.064, 0.078, 0.066),
            (-0.76, 0.14, -0.63, 0.060, 0.074, 0.062),
            (0.08, 0.95, 0.28, 0.064, 0.078, 0.066),
            (-0.22, 0.84, -0.49, 0.062, 0.076, 0.064),
            (-0.10, 0.36, -0.93, 0.058, 0.070, 0.060),
        ):
            _koffing_volcano_crater(body, c_main, r_main, (dx, dy, dz), br, lr, vh)
        for dx, dy, dz, dr in (
            (-0.46, -0.52, 0.72, 0.026),
            (0.42, -0.46, 0.78, 0.024),
            (-0.62, -0.48, -0.62, 0.024),
            (0.32, 0.68, 0.66, 0.025),
            (-0.52, 0.70, 0.48, 0.024),
            (0.18, -0.54, -0.82, 0.022),
        ):
            _koffing_porous_dimple(body, c_main, r_main, (dx, dy, dz), dr)
        _koffing_chin_fangs(body, c_main, r_main, 1.04, elev_deg=26.2)
        _koffing_skull_emblem(body, c_main, r_main, 1.02)

        # Thick sculpted porous violet gas-bridge tube + organic beveled ridge joining spheres solidly
        bridge_dir = (Vector(c_sub) - Vector(c_main)).normalized()
        p_br_a = Vector(c_main) + bridge_dir * (r_main * 0.68)
        p_br_b = Vector(c_sub) - bridge_dir * (r_sub * 0.68)
        p_br_m = (p_br_a + p_br_b) * 0.5 + Vector((0.0, 0.02, 0.01))
        L.catmull_tube(
            body,
            [p_br_a, p_br_m, p_br_b],
            [(0.146, 0.140), (0.128, 0.124), (0.132, 0.126)],
            segs=14,
            samples=3,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        u_br, v_br = core.ortho_frame(bridge_dir, Vector((0.0, 0.0, 1.0)))
        p_fold = p_br_a.lerp(p_br_b, 0.50) + Vector((0.0, 0.015, 0.008))
        c_rings = [
            core.axis_ring(p_fold - bridge_dir * 0.028, u_br, v_br, 0.126, 0.122, 14),
            core.axis_ring(p_fold, u_br, v_br, 0.142, 0.138, 14),
            core.axis_ring(p_fold + bridge_dir * 0.028, u_br, v_br, 0.126, 0.122, 14),
        ]
        body.loft(c_rings, lambda k, _i: "gas_hi" if k == 0 else "gas_royal", closed=True, cap_start="gas_royal", cap_end="gas_royal")
        _koffing_porous_dimple(body, tuple(p_fold), 0.138, (0.0, -0.82, 0.56), 0.018)

        # Secondary lower-right 18x11 twin gas-mine sphere + 2nd Joe face + fangs + skull-and-crossbones
        body.tag = "head"
        body.sphere(c_sub, r_sub, r_sub, r_sub, "gas_royal", segs=18, rings=11)
        for dx, dy, dz, br, lr, vh in (
            (0.36, 0.12, 0.92, 0.056, 0.070, 0.060),
            (0.92, 0.22, 0.32, 0.054, 0.066, 0.058),
            (0.76, 0.15, -0.63, 0.050, 0.062, 0.054),
            (0.18, 0.96, -0.22, 0.052, 0.064, 0.056),
            (0.22, -0.16, -0.96, 0.048, 0.058, 0.050),
        ):
            _koffing_volcano_crater(body, c_sub, r_sub, (dx, dy, dz), br, lr, vh)
        for dx, dy, dz, dr in (
            (0.46, -0.48, 0.74, 0.022),
            (-0.34, -0.48, 0.80, 0.021),
            (0.56, -0.46, -0.68, 0.021),
            (-0.22, 0.74, 0.64, 0.022),
        ):
            _koffing_porous_dimple(body, c_sub, r_sub, (dx, dy, dz), dr)
        _koffing_chin_fangs(body, c_sub, r_sub, 0.84, elev_deg=27.2)
        _koffing_skull_emblem(body, c_sub, r_sub, 0.80)

        # Prominent 3rd vestigial mini-bulb pod on rear-lower-right solidly bridged to both heads
        body.tag = "tail"
        c_bud = (0.07, 0.24, 0.22)
        r_bud = 0.146
        d_mb = (Vector(c_bud) - Vector(c_main)).normalized()
        d_sb = (Vector(c_bud) - Vector(c_sub)).normalized()
        body.tag = "body"
        L.catmull_tube(
            body,
            [Vector(c_main) + d_mb * (r_main * 0.70), Vector((0.00, 0.14, 0.38)), Vector(c_bud) - d_mb * (r_bud * 0.55)],
            [(0.094, 0.094), (0.076, 0.076), (0.084, 0.084)],
            segs=10,
            samples=2,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        body.tag = "head"
        L.catmull_tube(
            body,
            [Vector(c_sub) + d_sb * (r_sub * 0.70), Vector((0.23, 0.15, 0.33)), Vector(c_bud) - d_sb * (r_bud * 0.55)],
            [(0.082, 0.082), (0.068, 0.068), (0.074, 0.074)],
            segs=10,
            samples=2,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        body.tag = "tail"
        body.sphere(c_bud, r_bud, r_bud, r_bud, "gas_royal", segs=14, rings=9)
        _koffing_volcano_crater(body, c_bud, r_bud, (0.08, 0.70, -0.70), 0.040, 0.050, 0.042)
        _koffing_volcano_crater(body, c_bud, r_bud, (0.16, 0.90, 0.38), 0.038, 0.046, 0.038)
        _koffing_porous_dimple(body, c_bud, r_bud, (-0.50, 0.60, -0.62), 0.018)
        _koffing_porous_dimple(body, c_bud, r_bud, (0.62, 0.52, -0.58), 0.018)

        # 2 detached floating multi-layered toxic yellow-green smog clouds clearly separated from vents
        body.tag = "fx_a"
        _koffing_smog_cloud(body, (-0.62, 0.05, 1.01), 1.06, flip_x=-1)
        body.tag = "fx_b"
        _koffing_smog_cloud(body, (0.58, 0.07, 0.90), 0.96, flip_x=1)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), c_main),
        ("Head", "Body", c_sub, (c_sub[0], c_sub[1] - 0.04, c_sub[2] + 0.18)),
        ("Tail", "Body", (0.04, 0.16, 0.34), (0.10, 0.30, 0.29)),
        ("Arm.L", "Body", (0.14, 0.0, 0.46), (0.56, 0.08, 0.86)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.46), (-0.61, 0.08, 1.00)),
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
    """Gen-1 Rhyhorn (#111) powerhouse overlapping chiseled stone rhinoceros armor:
    layered faceted slate-grey polygonal armor shields with crisp dark seam crevices,
    forward-thrusting armored rhino wedge head with heavy brow crest, sharp pale-grey
    conical nasal horn, solid angular jaw plate, swept pointed triangular rock ears,
    chunky faceted dorsal spine ridges, stubby armored tail, and 4 heavy columnar
    elephantine clawed legs grounded cleanly on Z=0.
    """
    head_c = (0.0, -0.43, 0.415)
    head_r = (0.214, 0.194, 0.174)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "granite": "#838e9c",
            "plate_dk": "#4b5563",
            "plate_deep": "#272e38",
            "plate_lt": "#aebac8",
            "horn_lt": "#dce2ea",
            "ivory": "#efe8d6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="granite",
        sculpt_rim="plate_dk",
        sculpt_scale=(0.72, 0.68),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _bevel_slab(
        center: tuple[float, float, float],
        rx: float,
        ry: float,
        rz: float,
        pal_top: str,
        pal_side: str,
        tilt_x_deg: float = 0.0,
        tilt_y_deg: float = 0.0,
        tilt_z_deg: float = 0.0,
        n_sides: int = 6,
    ):
        cx, cy, cz = center
        ax, ay, az = math.radians(tilt_x_deg), math.radians(tilt_y_deg), math.radians(tilt_z_deg)
        cax, sax = math.cos(ax), math.sin(ax)
        cay, say = math.cos(ay), math.sin(ay)
        caz, saz = math.cos(az), math.sin(az)

        def xform(lx: float, ly: float, lz: float) -> Vector:
            y1 = ly * cax - lz * sax
            z1 = ly * sax + lz * cax
            x2 = lx * cay + z1 * say
            z2 = -lx * say + z1 * cay
            x3 = x2 * caz - y1 * saz
            y3 = x2 * saz + y1 * caz
            return Vector((cx + x3, cy + y3, cz + z2))

        rings = []
        for z_frac, s_frac in ((-0.80, 0.88), (-0.12, 1.04), (0.56, 0.86), (0.98, 0.50)):
            ring = []
            for i in range(n_sides):
                ang = 2.0 * math.pi * (i + 0.5) / n_sides
                ring.append(xform(math.cos(ang) * rx * s_frac, math.sin(ang) * ry * s_frac, rz * z_frac))
            rings.append(ring)
        body.loft(rings, lambda k, _i: pal_top if k >= 1 else pal_side, closed=True, cap_start=pal_side, cap_end=pal_top)

    def _carapace_shield(
        y_front: float,
        y_back: float,
        z_top_f: float,
        z_top_b: float,
        rx_f: float,
        rx_b: float,
        rz_f: float,
        rz_b: float,
        thick: float,
        max_theta_deg: float,
        n_arc: int,
        pal_crest: str,
        pal_flank: str,
        pal_rim: str,
        embed: float = 0.065,
    ):
        """Chiseled overlapping polygonal stone armor shield deeply seated into dark crevice core."""
        y_prof = [
            (0.00, 0.00, 0.90),
            (0.14, thick * 0.96, 0.99),
            (0.50, thick * 1.12, 1.02),
            (0.86, thick * 0.94, 0.99),
            (1.00, 0.00, 0.88),
        ]
        max_th = math.radians(max_theta_deg)
        outer_grid = []
        inner_grid = []
        for u_y, rad_out, span_s in y_prof:
            py = y_front + (y_back - y_front) * u_y
            z_top = z_top_f + (z_top_b - z_top_f) * u_y
            rx = rx_f + (rx_b - rx_f) * u_y
            rz = rz_f + (rz_b - rz_f) * u_y
            z_center = z_top - rz
            row_o = []
            row_i = []
            for j in range(n_arc + 1):
                frac = -1.0 + 2.0 * (j / n_arc)
                th = frac * max_th * span_s
                st, ct = math.sin(th), math.cos(th)
                ridge = 0.018 * max(0.0, 1.0 - abs(th) / 0.42)
                edge_taper = 1.0 - 0.42 * (abs(frac) ** 3)
                px_o = (rx + rad_out * edge_taper) * st
                pz_o = z_center + (rz + rad_out * edge_taper + ridge) * ct
                px_i = (rx - embed) * st
                pz_i = z_center + (rz - embed) * ct
                row_o.append(Vector((px_o, py, pz_o)))
                row_i.append(Vector((px_i, py, pz_i)))
            outer_grid.append(row_o)
            inner_grid.append(row_i)

        def _carapace_pal(k: int, j: int) -> str:
            if k in (0, 3):
                return pal_rim
            mid_j = n_arc // 2
            if abs(j - mid_j) <= 1 or abs(j + 1 - mid_j) <= 1:
                return pal_crest
            return pal_flank

        body.shell(outer_grid, inner_grid, _carapace_pal, pal_rim, pal_rim=pal_rim)

    # --- FORWARD-THRUSTING ARMORED RHINO HEAD, BROW CREST, CONICAL NASAL HORN & SWEPT EARS ---
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Swept-back broad pointed triangular rock ears deeply seated in upper-rear temple
        for side in (1, -1):
            ear_pts = [
                Vector((0.065 * side, head_c[1] + 0.005, head_c[2] + 0.085)),
                Vector((0.140 * side, head_c[1] + 0.055, head_c[2] + 0.145)),
                Vector((0.205 * side, head_c[1] + 0.140, head_c[2] + 0.225)),
                Vector((0.238 * side, head_c[1] + 0.225, head_c[2] + 0.295)),
                Vector((0.250 * side, head_c[1] + 0.285, head_c[2] + 0.335)),
            ]
            ear_dims = [
                (0.140, 0.092),
                (0.185, 0.108),
                (0.165, 0.084),
                (0.088, 0.048),
                (0.020, 0.014),
            ]
            ear_rings = []
            m_ep = len(ear_pts)
            for idx_e, (ep, (ew, et)) in enumerate(zip(ear_pts, ear_dims)):
                tan = (ear_pts[min(idx_e + 1, m_ep - 1)] - ear_pts[max(idx_e - 1, 0)]).normalized()
                u_e, v_e = core.ortho_frame(tan, Vector((0.30 * side, -0.82, 0.48)).normalized())
                hw, ht = ew * 0.5, et * 0.5
                ring = [
                    ep + u_e * hw - v_e * (ht * 0.15),
                    ep + u_e * (hw * 0.45) + v_e * ht,
                    ep - u_e * (hw * 0.45) + v_e * ht,
                    ep - u_e * hw - v_e * (ht * 0.15),
                    ep - u_e * (hw * 0.52) - v_e * (ht * 0.85),
                    ep + u_e * (hw * 0.52) - v_e * (ht * 0.85),
                ]
                if side == -1:
                    ring.reverse()
                ear_rings.append(ring)

            def _ear_pal(k: int, i: int, s=side) -> str:
                if k == 0:
                    return "plate_dk"
                oi = i if s == 1 else (4 - i if i < 5 else 5)
                return "plate_lt" if oi in (0, 1, 2) else "granite"

            body.loft(
                ear_rings,
                _ear_pal,
                closed=True,
                cap_start="plate_dk",
                cap_end="plate_lt",
            )
            # Dark triangular ear-hollow wedge recessed into front face of swept ear
            _bevel_slab(
                (0.190 * side, head_c[1] + 0.115, head_c[2] + 0.215),
                0.044,
                0.036,
                0.064,
                "plate_deep",
                "plate_dk",
                tilt_x_deg=-26,
                tilt_y_deg=-28 * side,
                tilt_z_deg=24 * side,
                n_sides=5,
            )
            # Angular temple-to-cheek helmet plate framing sides of face cleanly
            _bevel_slab(
                (0.172 * side, head_c[1] + 0.005, head_c[2] + 0.068),
                0.072,
                0.132,
                0.088,
                "granite",
                "plate_dk",
                tilt_y_deg=30 * side,
                tilt_z_deg=-16 * side,
                n_sides=6,
            )

        # Heavy chiseled armored rhino brow crest + swept-back crown helmet hood
        _bevel_slab((0.0, head_c[1] - 0.018, head_c[2] + 0.148), 0.205, 0.135, 0.058, "plate_lt", "granite", tilt_x_deg=-22, n_sides=6)
        _bevel_slab((0.0, head_c[1] + 0.095, head_c[2] + 0.145), 0.232, 0.155, 0.082, "granite", "plate_dk", tilt_x_deg=-8, n_sides=6)

        # Solid angular lower jaw / chin shield integrated cleanly into V-chest
        _bevel_slab((0.0, head_c[1] - 0.025, head_c[2] - 0.134), 0.168, 0.125, 0.046, "granite", "plate_dk", tilt_x_deg=18, n_sides=6)

        for side in (1, -1):
            _bevel_slab(
                (0.188 * side, head_c[1] + 0.030, head_c[2] - 0.026),
                0.076,
                0.150,
                0.096,
                "plate_lt",
                "plate_dk",
                tilt_y_deg=20 * side,
                tilt_z_deg=-20 * side,
                n_sides=6,
            )
            # Subtle small ivory lower-jaw tusk nibs outside Joe's mouth band
            body.cone(
                (0.110 * side, head_c[1] - 0.132, head_c[2] - 0.104),
                (0.116 * side, head_c[1] - 0.150, head_c[2] - 0.078),
                0.015,
                "ivory",
                segs=5,
            )

        # Bold sharp conical pale-grey nasal horn cleanly seated above Joe's face
        horn_pts = [
            Vector((0.0, head_c[1] - 0.035, head_c[2] + 0.075)),
            Vector((0.0, head_c[1] - 0.175, head_c[2] + 0.142)),
            Vector((0.0, head_c[1] - 0.295, head_c[2] + 0.228)),
            Vector((0.0, head_c[1] - 0.380, head_c[2] + 0.320)),
        ]
        L.catmull_tube(
            body,
            horn_pts,
            [(0.096, 0.088), (0.076, 0.068), (0.044, 0.038), (0.006, 0.006)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "granite" if k == 0 else ("plate_lt" if k == 1 else "horn_lt"),
            cap_start="plate_dk",
            cap_end="horn_lt",
        )

    # --- OVERLAPPING CHISELED STONE ARMOR TORSO WITH CRISP DARK SEAM CREVICES ---
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        # Recessed dark inner stone crevice core so gaps between layered plates read as crisp dark seams
        core_pts = [
            Vector((0.0, -0.35, 0.33)),
            Vector((0.0, -0.14, 0.35)),
            Vector((0.0, 0.12, 0.33)),
            Vector((0.0, 0.34, 0.27)),
        ]
        L.catmull_tube(
            body,
            core_pts,
            [(0.27, 0.19), (0.31, 0.21), (0.29, 0.20), (0.19, 0.14)],
            segs=16,
            samples=2,
            pal_fn="plate_deep",
            cap_start="plate_deep",
            cap_end="plate_deep",
        )
        # Clean angular stone V-brisket chest shield sloped cleanly toward belly
        _bevel_slab((0.0, -0.30, 0.20), 0.19, 0.09, 0.11, "granite", "plate_dk", tilt_x_deg=56, n_sides=6)

        # 3 sculpted segmented ribbed back & flank carapace armor plates separated by crisp dark crevices
        _carapace_shield(-0.35, -0.09, 0.59, 0.62, 0.31, 0.34, 0.21, 0.23, 0.056, 94.0, 10, "plate_lt", "granite", "plate_dk", embed=0.065)
        _carapace_shield(-0.07, 0.15, 0.61, 0.58, 0.33, 0.32, 0.22, 0.21, 0.054, 92.0, 10, "plate_lt", "granite", "plate_dk", embed=0.065)
        _carapace_shield(0.17, 0.37, 0.56, 0.46, 0.29, 0.21, 0.19, 0.15, 0.046, 88.0, 10, "granite", "granite", "plate_dk", embed=0.055)

        # Chunky faceted dorsal spine ridge plates rooted along back midline (Gen-1 angular stone crest)
        crest_stations = [
            (-0.27, 0.46, 0.59, 0.096),
            (-0.17, 0.48, 0.77, 0.106),
            (-0.08, 0.48, 0.78, 0.100),
            (0.01, 0.48, 0.64, 0.082),
            (0.11, 0.46, 0.74, 0.094),
            (0.20, 0.43, 0.70, 0.082),
            (0.30, 0.37, 0.54, 0.062),
            (0.36, 0.32, 0.44, 0.042),
        ]
        crest_rings = []
        for cy, cz_bot, cz_top, cw in crest_stations:
            cz_mid = cz_bot + (cz_top - cz_bot) * 0.50
            hw = cw * 0.5
            crest_rings.append([
                Vector((0.0, cy, cz_top)),
                Vector((hw * 0.62, cy, cz_mid)),
                Vector((hw, cy, cz_bot)),
                Vector((-hw, cy, cz_bot)),
                Vector((-hw * 0.62, cy, cz_mid)),
            ])
        body.loft(
            crest_rings,
            lambda k, i: "plate_lt" if i in (0, 4) else ("granite" if k in (1, 2, 3, 4, 5) else "plate_dk"),
            closed=True,
            cap_start="plate_dk",
            cap_end="plate_dk",
        )

        # Sculpted polygonal shoulder armor & hip haunch shields hugging outer upper legs tightly (zero horizontal shelves!)
        for side in (1, -1):
            _bevel_slab(
                (0.285 * side, -0.18, 0.35),
                0.085,
                0.145,
                0.135,
                "plate_lt",
                "plate_dk",
                tilt_y_deg=24 * side,
                tilt_z_deg=10 * side,
                n_sides=6,
            )
            _bevel_slab(
                (0.270 * side, 0.20, 0.32),
                0.080,
                0.138,
                0.128,
                "granite",
                "plate_dk",
                tilt_y_deg=22 * side,
                tilt_z_deg=-8 * side,
                n_sides=6,
            )

    # --- STUBBY FACETED ARMORED TAIL ---
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            [(0.0, 0.29, 0.29), (0.0, 0.43, 0.33), (0.0, 0.54, 0.39)],
            [(0.092, 0.084), (0.058, 0.052), (0.016, 0.014)],
            segs=7,
            samples=2,
            pal_fn=lambda k, _i: "plate_lt" if k >= 2 else "plate_dk",
            cap_start="plate_dk",
            cap_end="plate_lt",
        )

    # --- 4 HEAVY COLUMNAR ELEPHANTINE CLAWED LEGS GROUNDED CLEANLY ON Z=0 ---
    def _rhyhorn_pillar_leg(is_f: bool, side: int, tag: str, ly: float):
        body.tag = tag
        lx = 0.268 * side
        top_z = 0.31
        with L.mat_slot(body, "matte"):
            # Deeply seated armored hip/shoulder socket inside torso core
            body.sphere((lx * 0.76, ly, top_z), 0.152, 0.152, 0.142, "granite", segs=10, rings=6)
            leg_pts = (
                [
                    ((lx * 0.80, ly, top_z), 0.142, 0.148),
                    ((lx * 1.00, ly + 0.008, 0.180), 0.128, 0.134),
                    ((lx, ly - 0.014, 0.072), 0.124, 0.130),
                    ((lx, ly - 0.014, 0.024), 0.126, 0.132),
                ]
                if is_f
                else [
                    ((lx * 0.80, ly, top_z), 0.148, 0.156),
                    ((lx * 1.01, ly - 0.014, 0.185), 0.132, 0.138),
                    ((lx * 1.00, ly - 0.014, 0.078), 0.126, 0.132),
                    ((lx, ly - 0.014, 0.024), 0.126, 0.132),
                ]
            )
            body.limb(leg_pts, "granite", segs=8, cap_start="granite", cap_end="plate_dk")
            # Broad grounded dark stone foot cuff solidly on Z=0
            body.cone((lx, ly - 0.014, 0.006), (lx, ly - 0.014, 0.062), 0.136, "plate_dk", segs=8, r_tip=0.126)
            # Faceted knee/thigh armor bevel plate integrated cleanly into leg front
            _bevel_slab((lx, ly - 0.098, 0.188), 0.096, 0.056, 0.088, "plate_lt", "plate_dk", tilt_x_deg=78, n_sides=6)
            # 2 bold sculpted pale-ivory wedge claws per foot!
            for tx_off in (-0.048, 0.048):
                toe_cx = lx + tx_off
                toe_cy = ly - 0.114
                toe_rings = [
                    [
                        Vector((toe_cx - 0.038, toe_cy + 0.036, 0.008)),
                        Vector((toe_cx + 0.038, toe_cy + 0.036, 0.008)),
                        Vector((toe_cx + 0.032, toe_cy + 0.036, 0.068)),
                        Vector((toe_cx - 0.032, toe_cy + 0.036, 0.068)),
                    ],
                    [
                        Vector((toe_cx - 0.034, toe_cy - 0.022, 0.007)),
                        Vector((toe_cx + 0.034, toe_cy - 0.022, 0.007)),
                        Vector((toe_cx + 0.022, toe_cy - 0.022, 0.052)),
                        Vector((toe_cx - 0.022, toe_cy - 0.022, 0.052)),
                    ],
                    [
                        Vector((toe_cx - 0.018, toe_cy - 0.066, 0.008)),
                        Vector((toe_cx + 0.018, toe_cy - 0.066, 0.008)),
                        Vector((toe_cx + 0.010, toe_cy - 0.056, 0.028)),
                        Vector((toe_cx - 0.010, toe_cy - 0.056, 0.028)),
                    ],
                ]
                body.loft(toe_rings, lambda k, _i: "ivory" if k == 0 else "horn", closed=True, cap_start="plate_dk", cap_end="ivory")

    for is_f, ly in ((True, -0.20), (False, 0.22)):
        for side, tag in ((1, "arm_l" if is_f else "leg_l"), (-1, "arm_r" if is_f else "leg_r")):
            _rhyhorn_pillar_leg(is_f, side, tag, ly)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, 0.36)),
        ("Body", "Root", (0.0, 0.02, 0.36), (0.0, -0.22, 0.38)),
        ("Head", "Body", (0.0, -0.25, 0.38), head_c),
        ("Tail", "Body", (0.0, 0.30, 0.29), (0.0, 0.54, 0.39)),
        ("Arm.L", "Body", (0.268, -0.20, 0.31), (0.268, -0.20, 0.02)),
        ("Arm.R", "Body", (-0.268, -0.20, 0.31), (-0.268, -0.20, 0.02)),
        ("Leg.L", "Root", (0.268, 0.22, 0.31), (0.268, 0.22, 0.02)),
        ("Leg.R", "Root", (-0.268, 0.22, 0.31), (-0.268, 0.22, 0.02)),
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
    """Massive, lush dense woven spherical nest of thick curling cobalt-and-navy faceted vines
    wrapping across front, crown, sides, and back around a pitch-black shadow interior cleanly
    framing Joe's face (zero clipping), with curling organic tendrils and gleaming crimson boots.
    """
    fc = (0.0, -0.02, 0.505)
    fr = (0.228, 0.240, 0.228)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "core": "#05060b",
            "vine_mid": "#2f5eb8",
            "vine_hi": "#528be8",
            "vine_dk": "#1d3e86",
            "vine_deep": "#122758",
            "crimson": "#e62e34",
            "crimson_lt": "#ff5a52",
            "crimson_dk": "#96141a",
            "ankle_blk": "#0b0d14",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.017,
    )
    body.tag = "body"
    # Deep pitch-black shadow interior sphere behind Joe's face & inside the woven vine nest
    body.sphere((0.0, -0.008, 0.505), 0.242, 0.246, 0.242, "core", segs=18, rings=12)

    def _safe_pt(p, r_tube: float):
        px, py, pz = p[0], p[1], p[2]
        if py < fc[1] - 0.03:
            dx, dz = px - fc[0], pz - fc[2]
            d = math.hypot(dx, dz)
            r_min = 0.144 + r_tube
            if d < r_min:
                if d < 1e-5:
                    dx, dz, d = 0.0, 1.0, 1.0
                scale = r_min / d
                px = fc[0] + dx * scale
                pz = fc[2] + dz * scale
        return Vector((px, py, pz))

    def _vine_coil(pts_list, r_tube: float, v_pal: str, samples: int = 2, segs: int = 8):
        vecs = [_safe_pt(p, r_tube) for p in pts_list]
        radii = [(r_tube, r_tube)] * len(vecs)
        L.catmull_tube(body, vecs, radii, segs=segs, samples=samples, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    def _vine_tendril(pts_list, r_base: float, v_pal: str, r_tip_frac: float = 0.56):
        vecs = [_safe_pt(p, r_base) for p in pts_list]
        n = len(vecs)
        radii = []
        for idx in range(n):
            t = idx / max(1, n - 1)
            r = r_base * (1.0 - (1.0 - r_tip_frac) * (t ** 1.25))
            radii.append((r, r))
        L.catmull_tube(body, vecs, radii, segs=8, samples=2, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    def _braid_arc(
        th_start: float,
        th_end: float,
        phi_base: float,
        phi_amp: float,
        phi_freq: float,
        rad_base: float,
        rad_wave: float,
        phase: float,
        r_tube: float,
        v_pal: str,
        n_pts: int = 12,
        tuck_ends: bool = True,
    ):
        """Undulating spherical vine coil wrapping organically over the core.
        th=0 is FRONT (-Y), th=90 is +X, th=180 is BACK (+Y), th=270 is -X.
        """
        pts = []
        for k in range(n_pts):
            t = k / max(1, n_pts - 1)
            th = th_start + (th_end - th_start) * t
            w_s = math.sin(t * math.pi * phi_freq + phase)
            phi = phi_base + phi_amp * w_s
            rad = rad_base + rad_wave * math.cos(t * math.pi * phi_freq + phase)
            if tuck_ends and (k == 0 or k == n_pts - 1):
                rad = min(rad, 0.235)
            cp, sp = math.cos(phi), math.sin(phi)
            px = fc[0] + rad * cp * math.sin(th)
            py = fc[1] - rad * cp * math.cos(th)
            pz = fc[2] + rad * sp
            pts.append((px, py, pz))
        _vine_coil(pts, r_tube, v_pal, samples=2, segs=8)

    with L.mat_slot(body, "matte"):
        # 1) Dense spherical under-weave eliminating bald gaps across flanks, crown, belly & rear
        for lat_deg, r_lat, p_col, ph in (
            (68.0, 0.046, "vine_deep", 0.2),
            (48.0, 0.048, "vine_dk", 1.1),
            (28.0, 0.050, "vine_deep", 2.0),
            (8.0, 0.050, "vine_dk", 0.5),
            (-12.0, 0.050, "vine_deep", 1.5),
            (-32.0, 0.049, "vine_dk", 2.4),
            (-52.0, 0.048, "vine_deep", 0.9),
            (-70.0, 0.045, "vine_dk", 1.8),
        ):
            _braid_arc(
                math.radians(42.0),
                math.radians(318.0),
                math.radians(lat_deg),
                math.radians(16.0),
                3.0,
                0.278,
                0.018,
                ph,
                r_lat,
                p_col,
                n_pts=12,
            )

        # Diagonal & meridional inner weave closing crown/rear/belly seams completely
        for sx in (1, -1):
            _vine_coil([(0.20 * sx, 0.06, 0.72), (0.28 * sx, 0.14, 0.56), (0.24 * sx, 0.22, 0.36), (0.10 * sx, 0.22, 0.24)], 0.048, "vine_dk" if sx > 0 else "vine_deep")
            _vine_coil([(0.12 * sx, 0.18, 0.74), (-0.04 * sx, 0.27, 0.56), (-0.16 * sx, 0.22, 0.36), (-0.10 * sx, 0.10, 0.22)], 0.048, "vine_deep" if sx > 0 else "vine_dk")
            _vine_coil([(0.05 * sx, 0.02, 0.76), (0.16 * sx, 0.18, 0.68), (0.25 * sx, 0.08, 0.48), (0.20 * sx, -0.04, 0.30)], 0.047, "vine_mid" if sx > 0 else "vine_dk")

        # 2) Lush thick intertwined face-framing coils nestling organically around Joe's dark recess
        # Brow & forehead overlapping S-braids
        _vine_coil(
            [(-0.27, -0.06, 0.58), (-0.16, -0.20, 0.66), (0.01, -0.23, 0.69), (0.17, -0.19, 0.71), (0.28, -0.03, 0.61)],
            0.050,
            "vine_hi",
        )
        _vine_coil(
            [(0.27, -0.05, 0.56), (0.15, -0.22, 0.64), (-0.03, -0.20, 0.72), (-0.18, -0.15, 0.70), (-0.28, 0.01, 0.60)],
            0.050,
            "vine_mid",
        )
        _vine_coil(
            [(-0.22, 0.02, 0.72), (-0.08, -0.14, 0.79), (0.09, -0.12, 0.80), (0.24, 0.04, 0.70)],
            0.050,
            "vine_dk",
        )
        _vine_coil(
            [(-0.14, -0.10, 0.75), (0.00, -0.21, 0.74), (0.14, -0.13, 0.75)],
            0.046,
            "vine_hi",
        )

        # Chin & lower-cheek weave tucking close under Joe's chin
        _vine_coil(
            [(-0.25, -0.10, 0.35), (-0.14, -0.23, 0.31), (0.00, -0.24, 0.30), (0.14, -0.22, 0.31), (0.25, -0.09, 0.35)],
            0.050,
            "vine_mid",
        )
        _vine_coil(
            [(-0.28, -0.02, 0.30), (-0.15, -0.18, 0.23), (0.00, -0.21, 0.21), (0.15, -0.18, 0.23), (0.28, -0.02, 0.30)],
            0.050,
            "vine_hi",
        )
        _vine_coil(
            [(0.22, -0.14, 0.33), (0.09, -0.23, 0.26), (-0.08, -0.22, 0.25), (-0.21, -0.13, 0.31)],
            0.047,
            "vine_dk",
        )

        # Cheek & temple interlacing S-coils framing the dark shadow opening asymmetrically
        _vine_coil(
            [(0.14, -0.16, 0.69), (0.21, -0.23, 0.58), (0.19, -0.22, 0.47), (0.22, -0.20, 0.37), (0.13, -0.15, 0.28)],
            0.048,
            "vine_hi",
        )
        _vine_coil(
            [(-0.14, -0.16, 0.69), (-0.21, -0.22, 0.58), (-0.19, -0.23, 0.47), (-0.21, -0.19, 0.37), (-0.13, -0.15, 0.28)],
            0.048,
            "vine_mid",
        )
        # Asymmetric diagonal cross-over braids breaking up any circular ring look around the face
        _vine_coil([(0.02, -0.17, 0.72), (0.16, -0.24, 0.63), (0.25, -0.22, 0.48), (0.18, -0.24, 0.34), (0.04, -0.21, 0.27)], 0.047, "vine_dk")
        _vine_coil([(-0.04, -0.17, 0.72), (-0.17, -0.24, 0.62), (-0.24, -0.21, 0.46), (-0.17, -0.24, 0.33), (-0.03, -0.21, 0.26)], 0.047, "vine_hi")
        _vine_coil([(-0.22, -0.14, 0.64), (-0.12, -0.23, 0.67), (0.04, -0.23, 0.68), (0.19, -0.19, 0.62)], 0.045, "vine_mid")
        _vine_coil([(0.06, -0.16, 0.71), (0.21, -0.24, 0.62), (0.31, -0.14, 0.50), (0.29, -0.04, 0.36)], 0.049, "vine_dk")
        _vine_coil([(-0.07, -0.16, 0.71), (-0.21, -0.24, 0.62), (-0.31, -0.13, 0.50), (-0.29, -0.03, 0.36)], 0.049, "vine_hi")
        _vine_coil([(0.30, -0.06, 0.60), (0.27, -0.21, 0.43), (0.17, -0.25, 0.29), (0.00, -0.22, 0.23)], 0.048, "vine_mid")
        _vine_coil([(-0.30, -0.06, 0.60), (-0.27, -0.21, 0.43), (-0.17, -0.25, 0.29), (0.00, -0.22, 0.23)], 0.048, "vine_dk")
        # Extra lower-rear & underside coils closing any underside/rear gaps
        _vine_coil([(-0.20, 0.16, 0.28), (-0.06, 0.26, 0.24), (0.10, 0.25, 0.26), (0.22, 0.15, 0.30)], 0.048, "vine_deep")
        _vine_coil([(-0.16, 0.24, 0.40), (0.00, 0.31, 0.34), (0.16, 0.24, 0.40)], 0.048, "vine_dk")

        # 3) Massive outer volumetric spherical woven coils wrapping crown, shoulders, flanks, belly & back
        outer_braids = (
            (46.0, 174.0, 32.0, 22.0, 2.2, 0.326, 0.028, 0.3, 0.052, "vine_mid"),
            (-46.0, -174.0, 30.0, 22.0, 2.2, 0.328, 0.028, 1.5, 0.052, "vine_hi"),
            (44.0, 176.0, 2.0, 24.0, 2.4, 0.336, 0.030, 2.1, 0.053, "vine_hi"),
            (-44.0, -176.0, 0.0, 24.0, 2.4, 0.334, 0.030, 0.7, 0.053, "vine_dk"),
            (46.0, 172.0, -26.0, 20.0, 2.0, 0.328, 0.026, 0.9, 0.051, "vine_dk"),
            (-46.0, -172.0, -28.0, 20.0, 2.0, 0.330, 0.026, 2.3, 0.051, "vine_mid"),
            (44.0, 170.0, 56.0, 18.0, 1.8, 0.318, 0.024, 1.2, 0.049, "vine_dk"),
            (-44.0, -170.0, 54.0, 18.0, 1.8, 0.320, 0.024, 2.6, 0.049, "vine_mid"),
            (48.0, 168.0, -52.0, 16.0, 1.8, 0.312, 0.024, 0.2, 0.049, "vine_mid"),
            (-48.0, -168.0, -54.0, 16.0, 1.8, 0.314, 0.024, 1.9, 0.049, "vine_hi"),
            (102.0, 258.0, 24.0, 26.0, 2.5, 0.338, 0.028, 0.4, 0.052, "vine_hi"),
            (106.0, 254.0, -8.0, 26.0, 2.5, 0.340, 0.028, 2.1, 0.052, "vine_mid"),
            (114.0, 246.0, -38.0, 22.0, 2.2, 0.326, 0.024, 1.1, 0.050, "vine_dk"),
            (118.0, 242.0, 54.0, 18.0, 2.0, 0.322, 0.024, 1.4, 0.049, "vine_dk"),
            (124.0, 236.0, -60.0, 14.0, 1.8, 0.304, 0.020, 0.1, 0.048, "vine_deep"),
        )
        for th0, th1, pb, pa, pf, rb, rw, ph, rt, pc in outer_braids:
            _braid_arc(math.radians(th0), math.radians(th1), math.radians(pb), math.radians(pa), pf, rb, rw, ph, rt, pc, n_pts=12)

        # Over-the-crown & rear-spine looping outer coils (creates dense lush silhouette all around)
        _vine_coil([(0.04, -0.06, 0.76), (0.11, 0.08, 0.85), (0.03, 0.27, 0.73), (-0.06, 0.35, 0.51), (0.01, 0.27, 0.26)], 0.052, "vine_hi")
        _vine_coil([(-0.08, -0.04, 0.75), (-0.14, 0.14, 0.81), (-0.07, 0.32, 0.61), (0.07, 0.31, 0.39), (-0.02, 0.19, 0.22)], 0.051, "vine_mid")
        _vine_coil([(0.16, 0.00, 0.73), (0.24, 0.14, 0.68), (0.24, 0.28, 0.46), (0.12, 0.28, 0.26)], 0.050, "vine_dk")
        _vine_coil([(-0.16, 0.00, 0.73), (-0.24, 0.14, 0.68), (-0.24, 0.28, 0.46), (-0.12, 0.28, 0.26)], 0.050, "vine_hi")

        # 4) Rich looping & curling organic tendrils (graceful curved C/S hooks, NOT stiff straight spikes!)
        tendrils = (
            # Top-crown curling loops
            ([(0.08, -0.02, 0.73), (0.16, -0.07, 0.84), (0.27, -0.08, 0.88), (0.34, -0.03, 0.82), (0.30, 0.03, 0.76)], 0.048, "vine_hi"),
            ([(-0.09, -0.03, 0.73), (-0.18, -0.08, 0.83), (-0.29, -0.06, 0.87), (-0.35, 0.00, 0.80), (-0.30, 0.05, 0.74)], 0.048, "vine_mid"),
            # Upper-side S-curls
            ([(0.24, -0.04, 0.60), (0.36, -0.08, 0.65), (0.43, -0.05, 0.69), (0.44, 0.02, 0.62), (0.38, 0.06, 0.56)], 0.049, "vine_mid"),
            ([(-0.24, -0.03, 0.59), (-0.37, -0.07, 0.64), (-0.44, -0.03, 0.68), (-0.44, 0.03, 0.61), (-0.38, 0.07, 0.55)], 0.049, "vine_hi"),
            # Mid-flank sweeping curls
            ([(0.26, -0.08, 0.45), (0.38, -0.10, 0.46), (0.44, -0.04, 0.51), (0.41, 0.04, 0.56), (0.34, 0.07, 0.51)], 0.048, "vine_hi"),
            ([(-0.26, -0.08, 0.45), (-0.38, -0.09, 0.46), (-0.44, -0.03, 0.51), (-0.41, 0.05, 0.56), (-0.34, 0.08, 0.51)], 0.048, "vine_dk"),
            # Lower-cheek / hip curling hooks
            ([(0.22, -0.10, 0.34), (0.34, -0.13, 0.31), (0.41, -0.07, 0.36), (0.39, 0.01, 0.42)], 0.047, "vine_dk"),
            ([(-0.22, -0.10, 0.35), (-0.34, -0.12, 0.32), (-0.41, -0.06, 0.37), (-0.39, 0.02, 0.43)], 0.047, "vine_hi"),
            # Rear & upper-back curling loops
            ([(0.18, 0.14, 0.56), (0.31, 0.22, 0.63), (0.38, 0.25, 0.66), (0.35, 0.24, 0.57)], 0.047, "vine_hi"),
            ([(-0.18, 0.14, 0.54), (-0.31, 0.21, 0.61), (-0.38, 0.24, 0.64), (-0.35, 0.23, 0.55)], 0.047, "vine_dk"),
            ([(0.02, 0.16, 0.72), (0.07, 0.30, 0.79), (0.14, 0.36, 0.72), (0.09, 0.33, 0.63)], 0.047, "vine_mid"),
            ([(-0.04, 0.18, 0.42), (-0.09, 0.34, 0.46), (-0.15, 0.38, 0.53), (-0.08, 0.33, 0.58)], 0.046, "vine_mid"),
        )
        for tpts, rb, tp in tendrils:
            _vine_tendril(tpts, rb, tp)

    # --- 2 CUTE GLEAMING CRIMSON BOOTED FEET GROUNDED CLEANLY AT Z=0 ---
    def _tangela_boot(side: int, tag: str):
        body.tag = tag
        lx = 0.142 * side
        yaw = math.radians(18.0 * side)
        cy_rot, sy_rot = math.cos(yaw), math.sin(yaw)
        with L.mat_slot(body, "matte"):
            # Dark shadowed ankle deeply rooted inside vine core
            body.limb([((lx * 0.92, 0.0, 0.36), 0.050, 0.050), ((lx, -0.022, 0.105), 0.046, 0.046)], "ankle_blk", segs=8)
        with L.mat_slot(body, "gloss"):
            boot_stations = [
                (0.000, -0.056, 0.078, 0.118, "crimson_dk"),
                (0.018, -0.060, 0.088, 0.130, "crimson_dk"),
                (0.042, -0.062, 0.088, 0.130, "crimson"),
                (0.078, -0.056, 0.080, 0.118, "crimson"),
                (0.108, -0.040, 0.066, 0.090, "crimson_lt"),
                (0.132, -0.022, 0.052, 0.062, "crimson"),
            ]
            rings = []
            for bz, by, rx, ry, _p in boot_stations:
                ring = []
                for i in range(12):
                    ang = 2.0 * math.pi * i / 12.0
                    cy_f = math.sin(ang)
                    y_scale = ry * (1.14 if cy_f < 0 else 0.82)
                    dx = math.cos(ang) * rx
                    dy = cy_f * y_scale
                    rx_w = dx * cy_rot - dy * sy_rot
                    ry_w = dx * sy_rot + dy * cy_rot
                    ring.append(Vector((lx + rx_w, by + ry_w, bz)))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, _i: boot_stations[k][4],
                closed=True,
                cap_start="crimson_dk",
                cap_end="crimson_dk",
            )
            # Crisp gleaming boot collar cuff hugging the ankle
            body.cone((lx, -0.022, 0.112), (lx, -0.022, 0.146), 0.062, "crimson_lt", segs=10, r_tip=0.055)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _tangela_boot(side, tag)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.02, 0.62)),
        ("Head", "Body", (0.0, -0.04, 0.505), (0.0, -0.04, 0.69)),
        ("Tail", "Body", (0.0, 0.22, 0.505), (0.0, 0.40, 0.505)),
        ("Arm.L", "Body", (0.28, 0.0, 0.505), (0.40, -0.06, 0.505)),
        ("Arm.R", "Body", (-0.28, 0.0, 0.505), (-0.40, -0.06, 0.505)),
        ("Leg.L", "Root", (0.142, 0.0, 0.28), (0.142, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.142, 0.0, 0.28), (-0.142, -0.06, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


# --------------------------------------------------------------------------------------
# 15. #115 Kangaskhan (armored kangaroo-dino + Baby Joe peeking from belly pouch x2!)
# --------------------------------------------------------------------------------------
def build_kangaskhan_overhaul(spec: dict):
    """Majestic armored Gen-1 marsupial kaiju: ellipsoid-conformal cranial helmet & broad snout,
    pointed kangaroo ears, overlapping dark-brown beveled shoulder/dorsal/hip armor plates,
    strictly L/R-symmetric flush ridged cream belly, deep sculptural front pouch cradling
    an adorable plump lilac-purple baby Kangaskhan with a clear second Joe face, muscular
    3-clawed arms, powerful kangaroo haunches & clawed feet, and thick armored tail.
    """
    head_c = (0.0, -0.095, 1.060)
    head_r = (0.186, 0.172, 0.156)
    baby_c = (0.0, -0.358, 0.528)
    baby_r = (0.146, 0.130, 0.128)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "k_caramel": "#bc824e",
            "k_caramel_hi": "#d69d66",
            "k_caramel_dk": "#895830",
            "k_armor": "#543520",
            "k_armor_lt": "#734c30",
            "k_armor_dk": "#3a2213",
            "k_cream": "#f3e0c2",
            "k_cream_dk": "#d7bf99",
            "k_claw": "#f6f0df",
            "k_baby": "#b59ee0",
            "k_baby_hi": "#cfc0f2",
            "k_baby_dk": "#8169ad",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="k_caramel",
        sculpt_rim="k_armor",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
        extra_sculpted_heads=[("body", baby_c, baby_r, "k_baby", None, (0.86, 0.82))],
    )

    def _bevel_slab(
        center: tuple[float, float, float],
        rx: float,
        ry: float,
        rz: float,
        pal_top: str,
        pal_side: str,
        tilt_x_deg: float = 0.0,
        tilt_y_deg: float = 0.0,
        tilt_z_deg: float = 0.0,
        n_sides: int = 8,
    ):
        cx, cy, cz = center
        ax, ay, az = math.radians(tilt_x_deg), math.radians(tilt_y_deg), math.radians(tilt_z_deg)
        cax, sax = math.cos(ax), math.sin(ax)
        cay, say = math.cos(ay), math.sin(ay)
        caz, saz = math.cos(az), math.sin(az)

        def xform(lx: float, ly: float, lz: float) -> Vector:
            y1 = ly * cax - lz * sax
            z1 = ly * sax + lz * cax
            x2 = lx * cay + z1 * say
            z2 = -lx * say + z1 * cay
            x3 = x2 * caz - y1 * saz
            y3 = x2 * saz + y1 * caz
            return Vector((cx + x3, cy + y3, cz + z2))

        rings = []
        for z_frac, s_frac in ((-0.82, 0.84), (-0.15, 1.06), (0.52, 0.86), (0.96, 0.48)):
            ring = []
            for i in range(n_sides):
                ang = 2.0 * math.pi * (i + 0.5) / n_sides
                ring.append(xform(math.cos(ang) * rx * s_frac, math.sin(ang) * ry * s_frac, rz * z_frac))
            rings.append(ring)
        body.loft(rings, lambda k, _i: pal_top if k >= 1 else pal_side, closed=True, cap_start=pal_side, cap_end=pal_top)

    def _curved_armor_cap(
        center: tuple[float, float, float],
        rx: float,
        ry: float,
        rz: float,
        arch_z: float,
        pal_top: str,
        pal_edge: str,
        tilt_x_deg: float = 0.0,
        tilt_y_deg: float = 0.0,
        tilt_z_deg: float = 0.0,
        segs_u: int = 8,
        segs_v: int = 4,
    ):
        """Sculpt a curved, beveled, dome-hugging armor plate."""
        cx, cy, cz = center
        ax, ay, az = math.radians(tilt_x_deg), math.radians(tilt_y_deg), math.radians(tilt_z_deg)
        cax, sax = math.cos(ax), math.sin(ax)
        cay, say = math.cos(ay), math.sin(ay)
        caz, saz = math.cos(az), math.sin(az)

        def xform(lx: float, ly: float, lz: float) -> Vector:
            y1 = ly * cax - lz * sax
            z1 = ly * sax + lz * cax
            x2 = lx * cay + z1 * say
            z2 = -lx * say + z1 * cay
            x3 = x2 * caz - y1 * saz
            y3 = x2 * saz + y1 * caz
            return Vector((cx + x3, cy + y3, cz + z2))

        outer, inner = [], []
        for iv in range(segs_v + 1):
            v = -1.0 + 2.0 * (iv / segs_v)
            ro, ri = [], []
            for iu in range(segs_u + 1):
                u = -1.0 + 2.0 * (iu / segs_u)
                w_env = 1.0 - 0.18 * (v * v)
                lx = u * rx * w_env
                ly = v * ry
                dome = -arch_z * (u * u * 0.72 + v * v * 0.45)
                edge_drop = -rz * 0.35 * max(0.0, u * u + v * v - 0.65)
                ro.append(xform(lx, ly, rz * 0.52 + dome + edge_drop))
                ri.append(xform(lx * 0.94, ly * 0.94, -rz * 0.48 + dome))
            outer.append(ro)
            inner.append(ri)
        body.shell(outer, inner, pal_top, pal_edge, pal_rim=pal_edge)

    # 1. Form-fitting armored marsupial skull: ellipsoid-conformal crown helmet, broad snout & pointed ears
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Ellipsoid-conformal dark-brown cranial helmet hugging top & back of skull seamlessly
        h_outer, h_inner = [], []
        n_hu, n_hv = 12, 7
        for iv in range(n_hv + 1):
            v_f = iv / n_hv
            # Sweep from forehead brow crest (y < 0, top) over crown down to nape (y > 0, lower back)
            lat = math.radians(66.0) - v_f * math.radians(102.0)
            clat, slat = math.cos(lat), math.sin(lat)
            # Brow V-dip at center forehead, tapering smoothly at nape
            lon_span = math.radians(74.0) * (1.0 - 0.15 * (v_f ** 2))
            ro, ri = [], []
            for iu in range(n_hu + 1):
                u = -1.0 + 2.0 * (iu / n_hu)
                lon = u * lon_span
                # Back-facing azimuth centered on +Y
                dir_v = Vector((math.sin(lon) * clat, math.cos(lon) * clat if lat < 0.8 else -math.sin(lat - 0.4) * 0.1 + math.cos(lon) * clat, slat))
                # Actually parameterize directly via spherical coords from front-top brow -> crown -> nape:
                phi = math.radians(-26.0) + v_f * math.radians(146.0)  # -26 deg (forehead) -> +120 deg (nape)
                if iv == 0:
                    phi -= math.radians(8.0) * (1.0 - u * u)  # crisp V-brow peak above Joe's forehead!
                sp, cp = math.sin(phi), math.cos(phi)
                th = u * math.radians(72.0)
                nx_s = math.sin(th) * max(0.25, abs(sp) * 0.85 + 0.35)
                ny_s = sp
                nz_s = cp * math.cos(th * 0.72)
                n_dir = Vector((nx_s, ny_s, nz_s)).normalized()
                p_in = Vector((
                    head_c[0] + n_dir.x * head_r[0] * 0.90,
                    head_c[1] + n_dir.y * head_r[1] * 0.90,
                    head_c[2] + n_dir.z * head_r[2] * 0.90,
                ))
                thick_h = 0.032 * (1.0 - 0.35 * (u * u)) * (0.75 + 0.25 * math.sin(v_f * math.pi))
                p_out = Vector((
                    head_c[0] + n_dir.x * (head_r[0] + thick_h),
                    head_c[1] + n_dir.y * (head_r[1] + thick_h),
                    head_c[2] + n_dir.z * (head_r[2] + thick_h),
                ))
                ro.append(p_out)
                ri.append(p_in)
            h_outer.append(ro)
            h_inner.append(ri)
        body.shell(
            h_outer,
            h_inner,
            lambda k, _i: "k_armor_lt" if k in (1, 2, 3) else "k_armor",
            "k_armor_dk",
            pal_rim="k_armor",
        )
        # Sleek beveled central cranial ridge plate on top of helmet
        _bevel_slab(
            (0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.96),
            0.056,
            0.125,
            0.026,
            "k_armor_lt",
            "k_armor",
            tilt_x_deg=-8.0,
            n_sides=6,
        )

        # Broad chiseled marsupial snout & lower jaw cleanly below Joe's chin (zero face clipping!)
        snout_pts = [
            (0.0, head_c[1] + 0.015, head_c[2] - 0.130),
            (0.0, head_c[1] - 0.072, head_c[2] - 0.140),
            (0.0, head_c[1] - 0.145, head_c[2] - 0.146),
        ]
        L.catmull_tube(
            body,
            snout_pts,
            [(0.142, 0.050), (0.128, 0.046), (0.098, 0.036)],
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "k_caramel_hi" if i in (0, 1, 11) else ("k_caramel_dk" if i in (5, 6, 7) else "k_caramel"),
            cap_start="k_caramel_dk",
            cap_end="k_caramel_hi",
            up_hint=Vector((0.0, 0.0, 1.0)),
        )
        for side in (1, -1):
            # Crisp pointed kangaroo ears deeply seated in skull with cream inner hollow & dark-brown tips
            ear_pts = [
                Vector((0.090 * side, head_c[1] + 0.018, head_c[2] + 0.086)),
                Vector((0.155 * side, head_c[1] + 0.030, head_c[2] + 0.178)),
                Vector((0.215 * side, head_c[1] + 0.045, head_c[2] + 0.262)),
                Vector((0.258 * side, head_c[1] + 0.060, head_c[2] + 0.336)),
            ]
            L.catmull_tube(
                body,
                ear_pts,
                [(0.056, 0.042), (0.064, 0.036), (0.046, 0.026), (0.010, 0.008)],
                segs=10,
                samples=2,
                pal_fn=lambda k, i: "k_armor" if (k >= 5 or i in (4, 5, 6)) else ("k_cream" if (1 <= k <= 4 and i in (0, 1, 9)) else "k_caramel"),
                cap_start="k_caramel",
                cap_end="k_armor",
                up_hint=Vector((0.0, -1.0, 0.22)),
            )

    # 2. Heavy-hipped caramel marsupial titan torso + strictly L/R-symmetric flush ridged cream belly
    body.tag = "body"
    hip_z, top_z = 0.22, 0.90
    segs = 20
    torso = core.Sec(
        [
            (hip_z - 0.06, 0.050, 0.340, 0.290, 0.318),
            (hip_z + 0.08, 0.018, 0.422, 0.355, 0.372),
            (hip_z + 0.24, -0.012, 0.388, 0.326, 0.342),
            (hip_z + 0.40, -0.030, 0.328, 0.274, 0.290),
            (top_z - 0.12, -0.048, 0.276, 0.232, 0.248),
            (top_z - 0.01, -0.075, 0.168, 0.144, 0.158),
        ],
        pf=0.90,
        pb=1.0,
    )
    wide_i = core.ring_front_set(segs, 4)
    narrow_i = core.ring_front_set(segs, 3)
    chest_i = core.ring_front_set(segs, 2)

    def kang_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_i:
            return "k_cream"
        if k == 3 and i in narrow_i:
            return "k_cream"
        if k == 4 and i in chest_i:
            return "k_cream"
        if i in (9, 10):
            return "k_caramel_dk"
        return "k_caramel"

    body.loft([torso.ring(z, segs) for z in torso.z], kang_pal, cap_start="k_caramel_dk", cap_end="k_caramel")
    L.neck_bridge(body, (0.0, -0.075, top_z - 0.02), 0.148, 0.132, (0.0, head_c[1] + 0.01, head_c[2] - 0.01), (1, 1, 1), "k_caramel", pal_front="k_cream", head_r=head_r)

    with L.mat_slot(body, "matte"):
        # Strictly L/R-symmetric flush horizontal cream belly ridges across chest above Baby's head
        for rz_b, rx_b, ry_b in ((0.815, 0.165, -0.242), (0.750, 0.198, -0.272), (0.685, 0.224, -0.294)):
            n_rb = 10
            rib_pts, rib_rads = [], []
            for j in range(n_rb + 1):
                u = -1.0 + 2.0 * (j / n_rb)
                ang = math.pi * 0.36 * u
                px = rx_b * math.sin(ang)
                py = -0.10 + (ry_b + 0.10) * math.cos(ang)
                rib_pts.append(Vector((px, py, rz_b - 0.010 * (u * u))))
                taper = 0.60 + 0.40 * (1.0 - u * u)
                rib_rads.append((0.024 * taper, 0.022 * taper))
            L.catmull_tube(
                body,
                rib_pts,
                rib_rads,
                segs=8,
                samples=1,
                pal_fn=lambda _k, idx: "k_cream_dk" if idx in (4, 5) else "k_cream",
                cap_start="k_cream_dk",
                cap_end="k_cream_dk",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )

        # Layered dark-brown beveled dorsal spine armor plates down Mama's back
        for dz_a, dy_a, rx_a, tilt_a in (
            (0.82, 0.19, 0.17, -18.0),
            (0.68, 0.24, 0.22, -6.0),
            (0.53, 0.27, 0.24, 6.0),
            (0.38, 0.25, 0.21, 16.0),
        ):
            _bevel_slab((0.0, dy_a, dz_a), rx_a, 0.086, 0.064, "k_armor_lt", "k_armor", tilt_x_deg=90.0 + tilt_a, n_sides=8)

        # Crisp overlapping dark-brown beveled hip/haunch armor plates on L/R outer flanks
        for side in (1, -1):
            _bevel_slab(
                (0.372 * side, 0.03, 0.405),
                0.040,
                0.125,
                0.072,
                "k_armor_lt",
                "k_armor",
                tilt_x_deg=12.0,
                tilt_y_deg=-18.0 * side,
                tilt_z_deg=6.0 * side,
                n_sides=8,
            )
            _bevel_slab(
                (0.395 * side, 0.04, 0.275),
                0.038,
                0.112,
                0.064,
                "k_armor",
                "k_armor_dk",
                tilt_x_deg=10.0,
                tilt_y_deg=-10.0 * side,
                tilt_z_deg=4.0 * side,
                n_sides=8,
            )

    # 3. DEEP sculptural front pouch cradling adorable plump lilac-purple Baby Kangaskhan + clear 2nd Joe face!
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.288, 0.415), 0.200, 0.095, 0.135, "k_armor_dk", segs=14, rings=7)

        pouch_outer = []
        pouch_inner = []
        pouch_rows = [
            (0.185, 0.155, -0.335, 0.038),
            (0.252, 0.218, -0.405, 0.045),
            (0.322, 0.242, -0.442, 0.048),
            (0.382, 0.236, -0.448, 0.046),
        ]
        n_p = 12
        for row_idx, (pz, prx, py_front, thick_p) in enumerate(pouch_rows):
            ro = []
            ri = []
            for j in range(n_p + 1):
                u = -1.0 + 2.0 * (j / n_p)
                ang = math.pi * 0.49 * u
                px = prx * math.sin(ang)
                side_lift = 0.068 * (u * u) if row_idx >= 2 else 0.025 * (u * u)
                py_o = -0.245 + (py_front + 0.245) * (math.cos(ang) ** 0.82)
                py_i = py_o + thick_p * math.cos(ang * 0.68)
                ro.append(Vector((px, py_o, pz + side_lift)))
                ri.append(Vector((px * 0.92, py_i, pz + side_lift + 0.010)))
            pouch_outer.append(ro)
            pouch_inner.append(ri)

        body.shell(
            pouch_outer,
            pouch_inner,
            lambda k, _i: "k_cream_dk" if k == 0 else "k_cream",
            "k_armor_dk",
            pal_rim="k_cream_dk",
        )
        # Plush rolled pouch lip hugging cleanly below Baby's chin (Baby chin z ≈ 0.422)
        L.catmull_tube(
            body,
            [
                (-0.228, -0.258, 0.450),
                (-0.145, -0.398, 0.402),
                (0.0, -0.448, 0.382),
                (0.145, -0.398, 0.402),
                (0.228, -0.258, 0.450),
            ],
            [(0.038, 0.036), (0.044, 0.038), (0.046, 0.040), (0.044, 0.038), (0.038, 0.036)],
            segs=10,
            samples=2,
            pal_fn="k_cream",
            cap_start="k_cream_dk",
            cap_end="k_cream_dk",
        )

        # Plump lilac-purple Baby Kangaskhan nestled snugly in the deep pouch
        body.sphere((0.0, -0.354, 0.395), 0.148, 0.112, 0.116, "k_baby", segs=14, rings=7)
        body.sphere((baby_c[0], baby_c[1] + 0.020, baby_c[2] + baby_r[2] * 0.70), 0.122, 0.108, 0.050, "k_baby", segs=12, rings=6)
        body.sphere((0.0, -0.420, 0.404), 0.078, 0.048, 0.042, "k_baby_hi", segs=10, rings=5)
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    Vector((0.078 * side, baby_c[1] + 0.018, baby_c[2] + 0.076)),
                    Vector((0.125 * side, baby_c[1] + 0.028, baby_c[2] + 0.150)),
                    Vector((0.152 * side, baby_c[1] + 0.036, baby_c[2] + 0.205)),
                ],
                [(0.044, 0.034), (0.044, 0.028), (0.015, 0.011)],
                segs=9,
                samples=2,
                pal_fn=lambda k, i: "k_baby_dk" if (k >= 4 or i in (3, 4)) else ("k_cream" if (1 <= k <= 3 and i in (0, 8)) else "k_baby"),
                cap_start="k_baby",
                cap_end="k_baby_dk",
                up_hint=Vector((0.0, -1.0, 0.18)),
            )
            L.catmull_tube(
                body,
                [
                    (0.105 * side, -0.356, 0.416),
                    (0.132 * side, -0.424, 0.398),
                    (0.124 * side, -0.458, 0.384),
                ],
                [(0.038, 0.036), (0.035, 0.032), (0.036, 0.030)],
                segs=8,
                samples=1,
                pal_fn="k_baby",
                cap_start="k_baby",
                cap_end="k_baby_hi",
            )
            body.sphere((0.122 * side, -0.464, 0.382), 0.036, 0.034, 0.028, "k_baby_hi", segs=8, rings=4)

    # 4. Massive sweeping armored kangaroo tail (Tail parented to Body!)
    body.tag = "tail"
    L.catmull_tube(
        body,
        [(0.0, 0.18, 0.28), (0.0, 0.52, 0.21), (0.0, 0.80, 0.29), (0.0, 1.00, 0.46)],
        [(0.205, 0.195), (0.148, 0.140), (0.088, 0.082), (0.024, 0.022)],
        segs=12,
        samples=3,
        pal_fn=lambda k, i: "k_caramel_dk" if i in (5, 6, 7) else "k_caramel",
        cap_start="k_caramel_dk",
        cap_end="k_caramel",
    )
    for ty_t, tz_t, rx_t, rz_t in ((0.44, 0.30, 0.094, 0.044), (0.66, 0.30, 0.072, 0.038), (0.85, 0.38, 0.050, 0.030)):
        _bevel_slab((0.0, ty_t, tz_t), rx_t, 0.082, rz_t, "k_armor_lt", "k_armor", tilt_x_deg=-16.0, n_sides=8)

    # 5. Overlapping dark-brown shoulder armor pauldrons + muscular 3-clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        _curved_armor_cap((0.268 * side, -0.025, 0.798), 0.125, 0.138, 0.046, 0.040, "k_armor_lt", "k_armor", tilt_y_deg=32.0 * side, segs_u=6, segs_v=4)
        _curved_armor_cap((0.342 * side, -0.032, 0.732), 0.112, 0.124, 0.042, 0.036, "k_armor", "k_armor_dk", tilt_y_deg=46.0 * side, segs_u=6, segs_v=4)

        body.tag = tag
        sh = Vector((0.260 * side, -0.035, 0.715))
        el = Vector((0.462 * side, -0.118, 0.612))
        hd = Vector((0.422 * side, -0.305, 0.675))
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.106, 0.100), (0.092, 0.086), (0.078, 0.074)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "k_caramel_hi" if k >= 3 else "k_caramel",
            cap_start="k_caramel",
            cap_end="k_caramel_hi",
        )
        body.sculpted_claw_hand(
            hd,
            (-0.16 * side, -1.0, 0.08),
            (0.0, 0.12, 1.0),
            (side, -0.16 * side, 0.0),
            0.080,
            "k_caramel_dk",
            "k_claw",
            fingers=3,
        )

    # 6. Powerful muscular kangaroo haunches & heavy 3-clawed stomping feet grounded cleanly at Z=0.0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx = 0.238 * side
        L.catmull_tube(
            body,
            [
                (hx * 0.90, 0.025, 0.305),
                (hx * 1.08, -0.068, 0.195),
                (hx * 1.04, 0.015, 0.105),
                (hx * 1.02, -0.015, 0.078),
            ],
            [(0.155, 0.168), (0.128, 0.142), (0.092, 0.098), (0.076, 0.076)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "k_caramel_dk" if k >= 5 else "k_caramel",
            cap_start="k_caramel",
            cap_end="k_caramel_dk",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )
        fx = hx * 1.02
        body.sphere((fx, -0.045, 0.042), 0.118, 0.158, 0.042, "k_caramel_dk", segs=10, rings=5)
        for toe_i in (-1, 0, 1):
            tx = fx + toe_i * 0.068
            ty_b = -0.145 + abs(toe_i) * 0.018
            L.catmull_tube(
                body,
                [(tx, ty_b + 0.04, 0.036), (tx + toe_i * 0.012, ty_b - 0.035, 0.030)],
                [(0.036, 0.030), (0.028, 0.024)],
                segs=7,
                samples=1,
                pal_fn="k_caramel_dk",
                cap_start="k_caramel_dk",
                cap_end="k_caramel_dk",
            )
            body.cone(
                (tx + toe_i * 0.012, ty_b - 0.030, 0.030),
                (tx + toe_i * 0.022, ty_b - 0.110, 0.012),
                0.024,
                "k_claw",
                segs=6,
                up_hint=Vector((0.0, 0.0, 1.0)),
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.04, 0.83)),
        ("Head", "Body", (0.0, -0.06, 0.83), head_c),
        ("Tail", "Body", (0.0, 0.18, 0.28), (0.0, 0.96, 0.38)),
        ("Arm.L", "Body", (0.260, -0.035, 0.715), (0.422, -0.305, 0.675)),
        ("Arm.R", "Body", (-0.260, -0.035, 0.715), (-0.422, -0.305, 0.675)),
        ("Leg.L", "Root", (0.238, 0.02, 0.305), (0.238, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.238, 0.02, 0.305), (-0.238, 0.0, 0.02)),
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


def _koi_unified_body(
    part: core.Part,
    flush_c: tuple[float, float, float],
    flush_r: tuple[float, float, float],
    rear_ctrl: list[tuple[float, float, float]],
    rear_rads: list[tuple[float, float]],
    pal_pos_fn,
    segs: int = 32,
    front_rings: int = 8,
    rear_samples: int = 6,
):
    """Build one seamless, watertight, faceted teardrop koi body from snout pole to tail peduncle.

    Front hemisphere matches `(flush_c, flush_r)` exactly for Joe's flush face plate,
    then flows tangent-continuously into the plump rear torso without any neck crease.
    """
    cx, cy, cz = flush_c
    rx0, ry0, rz0 = flush_r
    c_ref = Vector(flush_c)

    front_pole = Vector((cx, cy - ry0, cz))
    v_front = part.vert(front_pole)

    ring_pts: list[list[Vector]] = []
    ring_centers: list[Vector] = []

    # Front hemisphere rings (phi from just behind snout pole up to equator y = cy)
    for r in range(1, front_rings + 1):
        phi = -math.pi / 2 + (math.pi / 2) * (r / front_rings)
        cp, sp = math.cos(phi), math.sin(phi)
        py = cy + ry0 * sp
        crx, crz = max(1e-4, rx0 * cp), max(1e-4, rz0 * cp)
        c_r = Vector((cx, py, cz))
        ring_centers.append(c_r)
        ring_pts.append(
            [
                Vector((cx + crx * math.cos(2.0 * math.pi * s / segs), py, cz + crz * math.sin(2.0 * math.pi * s / segs)))
                for s in range(segs)
            ]
        )

    # Rear torso rings starting tangent from equator (skip index 0 duplicate of equator)
    pts = core.catmull([Vector(p) for p in rear_ctrl], samples=rear_samples)
    rv = core.catmull([Vector((r[0], r[1], 0.0)) for r in rear_rads], samples=rear_samples)
    for k in range(1, len(pts)):
        p = pts[k]
        r_vec = rv[k]
        ring_centers.append(p)
        ring_pts.append(
            [
                Vector((p.x + max(1e-4, r_vec.x) * math.cos(2.0 * math.pi * s / segs), p.y, p.z + max(1e-4, r_vec.y) * math.sin(2.0 * math.pi * s / segs)))
                for s in range(segs)
            ]
        )

    ring_verts = [[part.vert(p) for p in row] for row in ring_pts]

    # Front snout cap fan
    for s in range(segs):
        sn = (s + 1) % segs
        p_f = (front_pole + ring_pts[0][s] + ring_pts[0][sn]) / 3.0
        part.face((v_front, ring_verts[0][sn], ring_verts[0][s]), pal_pos_fn(c_ref, p_f))

    # Body quad rings
    for k in range(len(ring_verts) - 1):
        va, vb = ring_verts[k], ring_verts[k + 1]
        pa, pb = ring_pts[k], ring_pts[k + 1]
        c_mid = (ring_centers[k] + ring_centers[k + 1]) * 0.5
        for s in range(segs):
            sn = (s + 1) % segs
            p_m = (pa[s] + pa[sn] + pb[sn] + pb[s]) * 0.25
            part.face((va[s], va[sn], vb[sn], vb[s]), pal_pos_fn(c_mid, p_m))

    # Rear peduncle cap fan
    back_pole = pts[-1] + Vector((0.0, 0.006, 0.0))
    v_back = part.vert(back_pole)
    last_v = ring_verts[-1]
    last_p = ring_pts[-1]
    c_end = ring_centers[-1]
    for s in range(segs):
        sn = (s + 1) % segs
        p_b = (back_pole + last_p[s] + last_p[sn]) / 3.0
        part.face((last_v[s], last_v[sn], v_back), pal_pos_fn(c_end, p_b))


def _sculpt_koi_horn(
    part: core.Part,
    pts: list[Vector],
    radii: list[float],
    pal_ridge: str,
    pal_groove: str,
    flutes: int = 6,
    flute_amp: float = 0.0,
    twist_turns: float = 0.0,
    segs: int = 12,
    samples: int = 3,
):
    """Sculpt a deeply-seated faceted or spiral-fluted ivory forehead unicorn horn."""
    s_pts = core.catmull(pts, samples=samples)
    s_rad = core.catmull([Vector((r, 0.0, 0.0)) for r in radii], samples=samples)
    m = len(s_pts)
    rings = []
    prev_u = None
    up_hint = Vector((1.0, 0.0, 0.0))
    for k, (p, rv) in enumerate(zip(s_pts, s_rad)):
        t = k / max(1, m - 1)
        tan = s_pts[min(k + 1, m - 1)] - s_pts[max(k - 1, 0)]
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
        r_base = max(0.002, rv.x)
        twist = 2.0 * math.pi * twist_turns * t
        env = math.sin(math.pi * min(1.0, max(0.0, t))) ** 0.55 if flutes > 0 and flute_amp > 0 else 0.0
        ring = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            mod = 1.0 + flute_amp * env * math.cos(flutes * (th - twist))
            r_loc = r_base * mod
            ring.append(p + u * (math.cos(th) * r_loc) + v * (math.sin(th) * r_loc))
        rings.append(ring)

    def _horn_pal(k: int, s: int) -> str:
        if flute_amp > 0.04 and k >= 2:
            t = k / max(1, m - 1)
            twist = 2.0 * math.pi * twist_turns * t
            th = 2.0 * math.pi * (s + 0.5) / segs
            if math.cos(flutes * (th - twist)) < -0.15:
                return pal_groove
        return pal_ridge

    vr = part.loft(rings[:-1], _horn_pal, closed=True, cap_start=pal_groove)
    part.fan(vr[-1], s_pts[-1], pal_ridge)


def _sculpt_koi_lips(
    part: core.Part,
    flush_c: tuple[float, float, float],
    flush_r: tuple[float, float, float],
    pal_upper: str,
    pal_lower: str,
    pal_cleft: str,
    scale: float = 1.0,
):
    """Sculpt cute pouty fish lips deeply seated into the snout strictly below Joe's chin."""
    cx, cy, cz = flush_c
    _rx, ry, rz = flush_r
    frac_z = 0.695
    lz = cz - rz * frac_z
    # Exact ellipsoid snout surface at z = lz, then embed rear half of lips solidly inside snout
    y_surf = cy - ry * math.sqrt(max(0.05, 1.0 - frac_z * frac_z))
    ly = y_surf + 0.002 * scale
    # Cute compact overlapping kissy carp-lip cushion (rear half deeply embedded, front protruding cleanly)
    for side in (-1, 1):
        part.sphere(
            (cx + 0.010 * side * scale, ly - 0.003 * scale, lz + 0.003 * scale),
            0.017 * scale, 0.026 * scale, 0.009 * scale,
            pal_upper, segs=10, rings=5,
        )
    part.sphere((cx, ly - 0.002 * scale, lz - 0.004 * scale), 0.023 * scale, 0.027 * scale, 0.009 * scale, pal_lower, segs=12, rings=6)
    part.sphere((cx, ly - 0.014 * scale, lz - 0.0005 * scale), 0.012 * scale, 0.016 * scale, 0.0035 * scale, pal_cleft, segs=8, rings=4)


def _sculpt_koi_veil_fin(
    part: core.Part,
    root_pts,
    mid_pts,
    tip_pts,
    wave_hint: Vector,
    thick_root: float,
    thick_tip: float,
    pal_fn,
    pal_rim: str,
    side: int = 1,
    rows: int = 9,
    sub: int = 4,
    wave_amp: float = 0.036,
    wave_cycles: float = 3.2,
    lobes: int = 5,
    lobe_amp: float = 0.10,
    ray_pleat: float = 0.006,
    ray_count: int = 6,
):
    """Sculpt a flowing, watertight, scalloped & fluted koi fin mirrored cleanly across X for L/R symmetry."""
    rp = core.catmull([Vector(p) for p in root_pts], samples=sub)
    mp = core.catmull([Vector(p) for p in mid_pts], samples=sub)
    tp = core.catmull([Vector(p) for p in tip_pts], samples=sub)
    cols = len(rp)

    def _mir(v: Vector) -> Vector:
        return Vector((v.x * side, v.y, v.z))

    def _face(vs, pal_name: str):
        part.face(vs[::-1] if side < 0 else vs, pal_name)

    grid = []
    for r in range(rows + 1):
        v = r / rows
        row = []
        for j in range(cols):
            u = j / max(1, cols - 1)
            # Smooth rounded scalloped veil margin along outer edge
            lobe_wave = abs(math.sin(lobes * math.pi * u)) ** 0.72
            vc = max(0.0, min(1.08, v * (1.0 + lobe_amp * (v ** 1.45) * (lobe_wave - 0.32))))
            p = rp[j] * ((1.0 - vc) ** 2) + mp[j] * (2.0 * (1.0 - vc) * vc) + tp[j] * (vc * vc)
            if vc > 1.0:
                p = p + (tp[j] - mp[j]) * (vc - 1.0)

            across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
            along = tp[j] - rp[j]
            n = across.cross(along)
            if n.length < 1e-6:
                n = Vector(wave_hint)
            else:
                n.normalize()
            if n.dot(wave_hint) < 0:
                n = -n

            # Graceful undulating silk drape + crisp radial fin-ray flutes
            ripple = math.sin(u * math.pi * wave_cycles + v * 1.35) * wave_amp * (v ** 1.2)
            pleat = ray_pleat * math.cos(ray_count * 2.0 * math.pi * u) * math.sin(math.pi * min(1.0, v))
            p = p + n * (ripple + pleat)

            edge_env = max(0.30, math.sin(math.pi * u) ** 0.42)
            rib_thick = 1.0 + 0.28 * max(0.0, math.cos(ray_count * 2.0 * math.pi * u)) * (1.0 - 0.4 * v)
            ht = 0.5 * (thick_root + (thick_tip - thick_root) * (v ** 0.85)) * (0.48 + 0.52 * edge_env) * rib_thick
            row.append((_mir(p), _mir(n), ht))
        grid.append(row)

    top = [[part.vert(p + n * ht) for (p, n, ht) in row] for row in grid]
    bot = [[part.vert(p - n * ht) for (p, n, ht) in row] for row in grid]
    for r in range(rows):
        for j in range(cols - 1):
            p_col = pal_fn(r, j, cols, rows)
            _face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), p_col)
            _face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), p_col)
    for j in range(cols - 1):
        _face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
        _face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_fn(0, j, cols, rows))
    for r in range(rows):
        _face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_fn(r, 0, cols, rows))
        _face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_fn(r, cols - 1, cols, rows))


def build_seaking_overhaul(spec: dict):
    """Regal high-detail Gen-1 Seaking: athletic vibrant tangerine & jet-black calico-spotted
    koi warrior with crisp symmetric pearl-white throat bib & ventral belly, bold gleaming
    fluted spiral ivory forehead horn deeply seated, pouty coral-pink lips below Joe's chin,
    and crisp white-and-black striped multi-rayed dorsal, pectoral, pelvic & grand forked caudal fins.
    """
    z_lift = 0.06
    flush_c = (0.0, -0.21, 0.49 + z_lift)
    flush_r = (0.218, 0.194, 0.214)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "seaking_lip_hi": "#f48aa2",
            "seaking_lip_dk": "#d86480",
            "seaking_cleft": "#8c2b42",
            "seaking_tangerine": "#f26122",
            "seaking_orange_lt": "#ff8547",
            "seaking_white": "#ffffff",
            "seaking_fin_ray": "#dce5f2",
            "seaking_horn_hi": "#fbf6e8",
            "seaking_horn_grv": "#d5c6a3",
            "seaking_jet": "#191b22",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.56, 0.54),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.017,
    )

    body.tag = "body"

    def seaking_koi_pal(center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        y = pos.y
        ax = abs(pos.x)
        # Clean symmetric snowy-white throat bib curving smoothly under Joe's cheeks + clean white ventral belly
        if y < -0.04:
            bib_z = flush_c[2] - 0.050 - 1.35 * (ax ** 2)
            if pos.z < bib_z:
                return "seaking_white"
        elif nrm.z < -0.32:
            return "seaking_white"

        # Smooth symmetric calico saddle + tail peduncle collar (clean curves, zero choppy teeth)
        saddle_z = -0.16 + 7.5 * ((y - 0.08) ** 2)
        peduncle_z = -0.16 + 10.0 * ((y - 0.34) ** 2)
        if nrm.z > min(saddle_z, peduncle_z):
            return "seaking_jet"
        return "seaking_tangerine"

    # Athletic sleek koi warrior head + torso (single continuous closed loft)
    r_b = 0.256
    ctrl_fish = [
        flush_c,
        (0.0, -0.03, 0.482 + z_lift),
        (0.0, 0.13, 0.456 + z_lift),
        (0.0, 0.29, 0.432 + z_lift),
        (0.0, 0.43, 0.425 + z_lift),
    ]
    rads_fish = [
        (flush_r[0], flush_r[2]),
        (r_b, r_b * 1.05),
        (r_b * 0.78, r_b * 0.88),
        (0.108, 0.132),
        (0.056, 0.078),
    ]
    _koi_unified_body(
        body,
        flush_c,
        flush_r,
        ctrl_fish,
        rads_fish,
        seaking_koi_pal,
        segs=36,
        front_rings=9,
        rear_samples=8,
    )

    # Bold gleaming fluted spiral ivory forehead horn deeply seated + cute pouty coral-pink lips below Joe's chin
    with L.mat_slot(body, "gloss"):
        _sculpt_koi_horn(
            body,
            [
                Vector((0.0, flush_c[1] + 0.015, flush_c[2] + flush_r[2] * 0.34)),
                Vector((0.0, flush_c[1] - 0.052, flush_c[2] + flush_r[2] * 0.86)),
                Vector((0.0, flush_c[1] - 0.116, flush_c[2] + flush_r[2] + 0.110)),
                Vector((0.0, flush_c[1] - 0.168, flush_c[2] + flush_r[2] + 0.220)),
                Vector((0.0, flush_c[1] - 0.208, flush_c[2] + flush_r[2] + 0.305)),
            ],
            [0.062, 0.052, 0.036, 0.019, 0.004],
            "seaking_horn_hi",
            "seaking_horn_grv",
            flutes=6,
            flute_amp=0.16,
            twist_turns=2.2,
            segs=14,
            samples=3,
        )
        body.sphere((0.0, flush_c[1] - 0.038, flush_c[2] + flush_r[2] * 0.88), 0.054, 0.054, 0.040, "seaking_horn_grv", segs=10, rings=5)
        _sculpt_koi_lips(body, flush_c, flush_r, "seaking_lip_hi", "seaking_lip_dk", "seaking_cleft", scale=0.98)

    def _stripe_ray_pal(r: int, j: int, cols: int, rows: int, ray_count: int = 5, root_orange: bool = True) -> str:
        u = j / max(1, cols - 1)
        v = r / max(1, rows - 1)
        if r == 0:
            return "seaking_tangerine" if root_orange else "seaking_jet"
        if root_orange and r == 1 and (0.18 < u < 0.82):
            return "seaking_orange_lt"
        # Crisp tapered radial black-and-white fin-ray stripes & outer calico bands
        ray_u = (u * ray_count) % 1.0
        if v >= 0.42 and (0.34 < ray_u < 0.66):
            return "seaking_jet"
        if v >= 0.72 and ((0.14 < ray_u < 0.34) or (0.66 < ray_u < 0.86)) and ((int(u * ray_count) % 2) == 0):
            return "seaking_jet"
        return "seaking_fin_ray" if (ray_u < 0.12 or ray_u > 0.88) and r >= 2 else "seaking_white"

    def _dorsal_pal(r: int, j: int, cols: int, rows: int) -> str:
        u = j / max(1, cols - 1)
        v = r / max(1, rows - 1)
        if r == 0:
            return "seaking_jet"
        ray_u = (u * 4.0) % 1.0
        if v >= 0.48 and (0.28 < ray_u < 0.72):
            return "seaking_jet"
        return "seaking_fin_ray" if (ray_u < 0.10 or ray_u > 0.90) and r >= 2 else "seaking_white"

    def _pectoral_pal(r: int, j: int, cols: int, rows: int) -> str:
        return _stripe_ray_pal(r, j, cols, rows, ray_count=4, root_orange=True)

    def _tail_pal(r: int, j: int, cols: int, rows: int) -> str:
        return _stripe_ray_pal(r, j, cols, rows, ray_count=6, root_orange=True)

    # Regal billowing multi-rayed dorsal sail fin with crisp white & black radial stripes
    with L.mat_slot(body, "gloss"):
        d_root = [
            (0.0, -0.09, 0.67 + z_lift),
            (0.0, 0.04, 0.66 + z_lift),
            (0.0, 0.17, 0.61 + z_lift),
            (0.0, 0.30, 0.53 + z_lift),
        ]
        d_mid = [
            (0.0, -0.02, 0.86 + z_lift),
            (0.0, 0.13, 0.91 + z_lift),
            (0.0, 0.29, 0.84 + z_lift),
            (0.0, 0.42, 0.67 + z_lift),
        ]
        d_tip = [
            (0.0, 0.05, 1.01 + z_lift),
            (0.0, 0.23, 1.08 + z_lift),
            (0.0, 0.42, 0.96 + z_lift),
            (0.0, 0.54, 0.74 + z_lift),
        ]
        _sculpt_koi_veil_fin(
            body,
            d_root,
            d_mid,
            d_tip,
            Vector((1.0, 0.0, 0.0)),
            0.028,
            0.008,
            _dorsal_pal,
            "seaking_white",
            side=1,
            rows=8,
            sub=4,
            wave_amp=0.018,
            wave_cycles=2.4,
            lobes=4,
            lobe_amp=0.08,
            ray_pleat=0.005,
            ray_count=4,
        )

        # Broad swept multi-rayed pectoral & pelvic fins (mirrored symmetrically)
        for side, tag, leg_tag in ((1, "arm_l", "leg_l"), (-1, "arm_r", "leg_r")):
            body.tag = tag
            p_root = [
                (0.205, -0.10, 0.45 + z_lift),
                (0.220, -0.02, 0.42 + z_lift),
                (0.205, 0.06, 0.38 + z_lift),
                (0.165, 0.13, 0.35 + z_lift),
            ]
            p_mid = [
                (0.38, -0.04, 0.42 + z_lift),
                (0.44, 0.10, 0.37 + z_lift),
                (0.40, 0.22, 0.31 + z_lift),
                (0.29, 0.28, 0.27 + z_lift),
            ]
            p_tip = [
                (0.53, 0.06, 0.37 + z_lift),
                (0.60, 0.24, 0.29 + z_lift),
                (0.53, 0.38, 0.22 + z_lift),
                (0.37, 0.43, 0.19 + z_lift),
            ]
            _sculpt_koi_veil_fin(
                body,
                p_root,
                p_mid,
                p_tip,
                Vector((0.0, 0.0, 1.0)),
                0.024,
                0.007,
                _pectoral_pal,
                "seaking_white",
                side=side,
                rows=8,
                sub=4,
                wave_amp=0.022,
                wave_cycles=2.4,
                lobes=4,
                lobe_amp=0.09,
                ray_pleat=0.005,
                ray_count=4,
            )

            body.tag = leg_tag
            v_root = [
                (0.08, -0.01, 0.25 + z_lift),
                (0.09, 0.07, 0.24 + z_lift),
                (0.07, 0.15, 0.24 + z_lift),
            ]
            v_mid = [
                (0.15, 0.06, 0.16 + z_lift),
                (0.17, 0.15, 0.14 + z_lift),
                (0.14, 0.22, 0.16 + z_lift),
            ]
            v_tip = [
                (0.20, 0.14, 0.07 + z_lift),
                (0.22, 0.24, 0.05 + z_lift),
                (0.17, 0.31, 0.08 + z_lift),
            ]
            _sculpt_koi_veil_fin(
                body,
                v_root,
                v_mid,
                v_tip,
                Vector((0.0, 0.0, 1.0)),
                0.018,
                0.006,
                _pectoral_pal,
                "seaking_white",
                side=side,
                rows=5,
                sub=2,
                wave_amp=0.014,
                wave_cycles=2.2,
                lobes=3,
                lobe_amp=0.08,
                ray_pleat=0.004,
                ray_count=3,
            )

        # Grand forked warrior caudal tail fin sweeping dramatically backward with crisp radial stripes
        body.tag = "tail"
        t_root = [
            (0.008, 0.40, 0.49 + z_lift),
            (0.014, 0.39, 0.47 + z_lift),
            (0.016, 0.38, 0.45 + z_lift),
            (0.015, 0.38, 0.43 + z_lift),
            (0.016, 0.38, 0.41 + z_lift),
            (0.014, 0.39, 0.39 + z_lift),
            (0.008, 0.40, 0.37 + z_lift),
        ]
        t_mid = [
            (0.08, 0.63, 0.65 + z_lift),
            (0.14, 0.68, 0.59 + z_lift),
            (0.16, 0.70, 0.51 + z_lift),
            (0.10, 0.63, 0.43 + z_lift),
            (0.16, 0.70, 0.35 + z_lift),
            (0.14, 0.68, 0.27 + z_lift),
            (0.08, 0.63, 0.21 + z_lift),
        ]
        t_tip = [
            (0.13, 0.90, 0.80 + z_lift),
            (0.24, 1.00, 0.71 + z_lift),
            (0.26, 0.98, 0.56 + z_lift),
            (0.14, 0.76, 0.43 + z_lift),
            (0.26, 0.98, 0.29 + z_lift),
            (0.24, 1.00, 0.14 + z_lift),
            (0.13, 0.90, 0.06 + z_lift),
        ]
        for side in (1, -1):
            _sculpt_koi_veil_fin(
                body,
                t_root,
                t_mid,
                t_tip,
                Vector((1.0, 0.0, 0.0)),
                0.026,
                0.007,
                _tail_pal,
                "seaking_white",
                side=side,
                rows=10,
                sub=4,
                wave_amp=0.036,
                wave_cycles=3.2,
                lobes=6,
                lobe_amp=0.09,
                ray_pleat=0.007,
                ray_count=6,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14 + z_lift), (0.0, 0.02, 0.44 + z_lift)),
        ("Body", "Root", (0.0, 0.02, 0.44 + z_lift), (0.0, -0.18, 0.48 + z_lift)),
        ("Head", "Body", (0.0, -0.18, 0.48 + z_lift), (0.0, flush_c[1], flush_c[2] + flush_r[2])),
        ("Tail", "Body", (0.0, 0.36, 0.43 + z_lift), (0.0, 0.86, 0.44 + z_lift)),
        ("Arm.L", "Body", (r_b * 0.78, -0.04, 0.42 + z_lift), (r_b + 0.28, 0.16, 0.28 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.04, 0.42 + z_lift), (-r_b - 0.28, 0.16, 0.28 + z_lift)),
        ("Leg.L", "Root", (0.10, 0.04, 0.25 + z_lift), (0.16, 0.16, 0.08 + z_lift)),
        ("Leg.R", "Root", (-0.10, 0.04, 0.25 + z_lift), (-0.16, 0.16, 0.08 + z_lift)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=flush_c)


def build_starfish_overhaul(spec: dict):
    """Crisp jewel-faceted Staryujoe (#120) & twin-layered Starmiejoe (#121):
    sharp raised central dorsal ridges tapering along all star-prism arms, ornate
    beveled metallic-gold collar/cradle, and a gleaming multi-faceted vivid crimson
    ruby core cradled cleanly below Joe's face.
    """
    is_starmie = spec["id"] == "starmiejoe"
    cz = 0.55 if is_starmie else 0.49
    flush_c = (0.0, -0.026, cz + 0.018) if is_starmie else (0.0, -0.026, cz)
    flush_r = (0.124, 0.098, 0.124) if is_starmie else (0.128, 0.100, 0.128)
    pal_extra = (
        {
            "violet_mid": "#7749c4",
            "violet_hi": "#b084f5",
            "violet_dk": "#472082",
            "indigo_mid": "#4c278c",
            "indigo_hi": "#7c50cc",
            "indigo_dk": "#2c1258",
            "gold_hi": "#f7cf54",
            "gold_mid": "#dfa428",
            "gold_dk": "#a36f12",
            "ruby_glow": "#ff7a92",
            "ruby_hi": "#ff3b5c",
            "ruby_mid": "#c91435",
            "ruby_dk": "#6e0619",
        }
        if is_starmie
        else {
            "bronze_mid": "#cca04c",
            "bronze_hi": "#e8c46e",
            "bronze_dk": "#926828",
            "gold_hi": "#f7cf54",
            "gold_mid": "#e0a92e",
            "gold_dk": "#a36f12",
            "ruby_hi": "#ff4d6d",
            "ruby_mid": "#c91435",
            "ruby_dk": "#6e0619",
        }
    )
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.80) if is_starmie else (0.82, 0.82),
        flush_tag="body",
        flush_rim="gold_hi",
        flush_rim_width=0.018,
        flush_protrude=0.015,
    )

    # Crisp diamond-prism cross-section (Staryu untouched; Starmie uses beveled crystal spine profile)
    star_profile = [
        (0.00, -1.00),
        (0.40, -0.56),
        (0.84, -0.20),
        (1.00, 0.00),
        (0.80, 0.34),
        (0.40, 0.72),
        (0.00, 0.98),
        (-0.40, 0.72),
        (-0.80, 0.34),
        (-1.00, 0.00),
        (-0.84, -0.20),
        (-0.40, -0.56),
    ]
    starmie_profile = [
        (0.00, -1.06),
        (0.16, -0.82),
        (0.52, -0.44),
        (0.88, -0.14),
        (1.00, 0.00),
        (0.84, 0.28),
        (0.44, 0.68),
        (0.00, 0.96),
        (-0.44, 0.68),
        (-0.84, 0.28),
        (-1.00, 0.00),
        (-0.88, -0.14),
        (-0.52, -0.44),
        (-0.16, -0.82),
    ]

    def _sea_star_layer(
        center: tuple[float, float, float],
        arm_len: float,
        arm_w: float,
        arm_d: float,
        angle_offset_deg: float,
        pal_hi: str,
        pal_mid: str,
        pal_dk: str,
        arm_tags: list[str],
    ):
        """Jewel-faceted 5-pointed 3D convex star-prism with sharp raised central dorsal ridges."""
        cx, cy, cz_l = center
        body.tag = "body"
        # Solid sculpted central hub behind the gold collar (even segs=16 for strict L/R symmetry)
        body.sphere((cx, cy + 0.012, cz_l), arm_w * 1.24, arm_d * 0.74, arm_w * 1.24, pal_mid, segs=16, rings=8)
        body.sphere((cx, cy + arm_d * 0.18, cz_l), arm_w * 1.06, arm_d * 0.70, arm_w * 1.06, pal_dk, segs=16, rings=8)

        all_stations = [
            (0.03 * arm_len, arm_w * 1.06, arm_d * 1.00),
            (0.16 * arm_len, arm_w * 0.98, arm_d * 0.95),
            (0.35 * arm_len, arm_w * 0.81, arm_d * 0.85),
            (0.48 * arm_len, arm_w * 0.70, arm_d * 0.76),
            (0.64 * arm_len, arm_w * 0.54, arm_d * 0.63),
            (0.78 * arm_len, arm_w * 0.38, arm_d * 0.48),
            (0.89 * arm_len, arm_w * 0.22, arm_d * 0.32),
            (0.96 * arm_len, arm_w * 0.12, arm_d * 0.19),
            (1.00 * arm_len, arm_w * 0.04, arm_d * 0.08),
        ]

        active_profile = starmie_profile if is_starmie else star_profile

        def _arm_pal(_st_idx: int, i: int) -> str:
            if is_starmie:
                # Closed 14-seg ring: face i connects vert i -> (i+1)%14; mirror pairs are (0,13), (1,12), (2,11)...
                if i in (0, 13):
                    return pal_hi
                if i in (1, 2, 11, 12):
                    return pal_mid
                return pal_dk
            if i in (0, 11):
                return pal_hi
            if i in (1, 2, 9, 10):
                return pal_mid
            return pal_dk

        def _build_arm_seg(ang_rad: float, st_slice, seg_tag: str):
            body.tag = seg_tag
            ux, uz = math.sin(ang_rad), math.cos(ang_rad)
            px, pz = math.cos(ang_rad), -math.sin(ang_rad)
            rings = []
            for dist, rw, rd in st_slice:
                ox = cx + ux * dist
                oz = cz_l + uz * dist
                rings.append(
                    [Vector((ox + px * sx * rw, cy + sy * rd, oz + pz * sx * rw)) for sx, sy in active_profile]
                )
            body.loft(rings, _arm_pal, closed=True, cap_start=pal_dk, cap_end=pal_hi)

        for k in range(5):
            ang = math.radians(angle_offset_deg + k * 72.0)
            if arm_tags[k] in ("body", "tail"):
                _build_arm_seg(ang, all_stations, arm_tags[k])
            else:
                # Inner root on Body (0.03..0.35) + overlapping distal arm (0.27, 0.48..1.00) with ZERO coincident rings
                _build_arm_seg(ang, all_stations[:3], "body")
                inner_st = (0.27 * arm_len, arm_w * 0.88, arm_d * 0.90)
                _build_arm_seg(ang, [inner_st] + all_stations[3:], arm_tags[k])
        body.tag = "body"

    def _faceted_ruby_gem(gx: float, gy: float, gz: float, rx: float, rz: float):
        """Multi-tiered octagonal emerald/brilliant-cut ruby jewel in an ornate beveled gold bezel."""
        n_g = 8
        with L.mat_slot(body, "metal"):
            # Stepped beveled metallic-gold octagonal bezel frame
            seat_stations = [
                (0.032, 1.44, "gold_dk"),
                (0.012, 1.40, "gold_mid"),
                (-0.006, 1.28, "gold_hi"),
                (-0.016, 1.10, "gold_hi"),
            ]
            seat_rings = []
            for dy, sc, _p in seat_stations:
                ring = []
                for i in range(n_g):
                    a = math.radians(22.5 + i * 45.0)
                    ring.append(Vector((gx + math.cos(a) * rx * sc, gy + dy, gz + math.sin(a) * rz * sc)))
                seat_rings.append(ring)
            body.loft(
                seat_rings,
                lambda k, _i: seat_stations[min(k + 1, len(seat_stations) - 1)][2],
                closed=True,
                cap_start="gold_dk",
                cap_end="gold_hi",
            )
            if is_starmie:
                # 4 symmetric beveled golden bezel clasps gripping the octagonal ruby flanks
                for p_ang in (32.0, 148.0, 212.0, 328.0):
                    pa = math.radians(p_ang)
                    body.cone(
                        (gx + math.cos(pa) * rx * 1.38, gy + 0.002, gz + math.sin(pa) * rz * 1.38),
                        (gx + math.cos(pa) * rx * 0.94, gy - 0.024, gz + math.sin(pa) * rz * 0.94),
                        0.017,
                        "gold_hi",
                        segs=6,
                        r_tip=0.006,
                    )

        # Multi-faceted crimson ruby: glossy metallic directional facets + bright glowing raised table
        with L.mat_slot(body, "metal"):
            gem_stations = [
                (0.010, 0.96, "ruby_dk"),
                (-0.006, 1.04, "ruby_dk"),
                (-0.018, 0.86, "ruby_mid"),
                (-0.028, 0.62, "ruby_hi"),
                (-0.032, 0.38, "ruby_glow" if is_starmie else "ruby_hi"),
            ]
            g_rings = []
            for dy, sc, _p in gem_stations:
                ring = []
                for i in range(n_g):
                    a = math.radians(22.5 + i * 45.0)
                    ring.append(Vector((gx + math.cos(a) * rx * sc, gy + dy, gz + math.sin(a) * rz * sc)))
                g_rings.append(ring)
            body.loft(
                g_rings,
                lambda k, _i: gem_stations[min(k + 1, len(gem_stations) - 1)][2],
                closed=True,
                cap_start="ruby_dk",
                cap_end="ruby_glow" if is_starmie else "ruby_hi",
            )

    arm_tags = ["body", "arm_l", "leg_l", "leg_r", "arm_r"]
    with L.mat_slot(body, "matte"):
        if is_starmie:
            _sea_star_layer(
                (0.0, 0.018, cz),
                arm_len=0.568,
                arm_w=0.148,
                arm_d=0.118,
                angle_offset_deg=0.0,
                pal_hi="violet_hi",
                pal_mid="violet_mid",
                pal_dk="violet_dk",
                arm_tags=arm_tags,
            )
            _sea_star_layer(
                (0.0, 0.106, cz),
                arm_len=0.535,
                arm_w=0.138,
                arm_d=0.108,
                angle_offset_deg=36.0,
                pal_hi="indigo_hi",
                pal_mid="indigo_mid",
                pal_dk="indigo_dk",
                arm_tags=["tail"] * 5,
            )
            # Clean tight indigo crystal core fusing front & rear star layers seamlessly
            body.tag = "body"
            waist_rings = [
                [Vector((0.184 * math.cos(2 * math.pi * i / 16), 0.026, cz + 0.184 * math.sin(2 * math.pi * i / 16))) for i in range(16)],
                [Vector((0.168 * math.cos(2 * math.pi * i / 16), 0.062, cz + 0.168 * math.sin(2 * math.pi * i / 16))) for i in range(16)],
                [Vector((0.178 * math.cos(2 * math.pi * i / 16), 0.098, cz + 0.178 * math.sin(2 * math.pi * i / 16))) for i in range(16)],
            ]
            body.loft(waist_rings, "indigo_dk", closed=True, cap_start="indigo_mid", cap_end="indigo_dk")
        else:
            _sea_star_layer(
                (0.0, 0.034, cz),
                arm_len=0.585,
                arm_w=0.175,
                arm_d=0.144,
                angle_offset_deg=0.0,
                pal_hi="bronze_hi",
                pal_mid="bronze_mid",
                pal_dk="bronze_dk",
                arm_tags=arm_tags,
            )

    # --- ORNATE BEVELED METALLIC-GOLD COLLAR RING & STAR-CRADLE / ARM-STRAP ---
    body.tag = "body"
    with L.mat_slot(body, "metal"):
        if is_starmie:
            fz = flush_c[2]
            # Solid gold medallion cup seating Joe's flush face plate seamlessly
            body.sphere((0.0, -0.012, fz), 0.144, 0.106, 0.144, "gold_mid", segs=16, rings=8)

            # Crisp 16-faceted beveled golden collar ring around Joe's face
            n_bez = 16
            bez_stations = [
                (-0.112, 0.116, 0.116, "gold_hi"),
                (-0.092, 0.148, 0.148, "gold_hi"),
                (-0.050, 0.162, 0.162, "gold_hi"),
                (-0.002, 0.154, 0.154, "gold_mid"),
                (0.042, 0.132, 0.132, "gold_dk"),
            ]
            bez_rings = [
                [
                    Vector((rx_b * math.cos(2 * math.pi * i / n_bez), y_b, fz + rz_b * math.sin(2 * math.pi * i / n_bez)))
                    for i in range(n_bez)
                ]
                for y_b, rx_b, rz_b, _p in bez_stations
            ]
            body.loft(
                bez_rings,
                lambda k, _i: bez_stations[k][3],
                closed=True,
                cap_start="gold_hi",
                cap_end="gold_dk",
            )

            # Unified golden bridge-shield cradling both Joe's collar and the ruby bezel as one royal centerpiece
            bridge_rings = [
                [
                    Vector((-0.104, -0.088, fz - 0.100)),
                    Vector((0.0, -0.112, fz - 0.112)),
                    Vector((0.104, -0.088, fz - 0.100)),
                    Vector((0.092, 0.012, fz - 0.100)),
                    Vector((-0.092, 0.012, fz - 0.100)),
                ],
                [
                    Vector((-0.092, -0.096, cz - 0.168)),
                    Vector((0.0, -0.118, cz - 0.168)),
                    Vector((0.092, -0.096, cz - 0.168)),
                    Vector((0.080, 0.012, cz - 0.168)),
                    Vector((-0.080, 0.012, cz - 0.168)),
                ],
                [
                    Vector((-0.048, -0.072, cz - 0.256)),
                    Vector((0.0, -0.094, cz - 0.260)),
                    Vector((0.048, -0.072, cz - 0.256)),
                    Vector((0.040, 0.012, cz - 0.250)),
                    Vector((-0.040, 0.012, cz - 0.250)),
                ],
            ]
            body.loft(
                bridge_rings,
                lambda _k, i: "gold_hi" if i in (0, 1) else ("gold_mid" if i in (2, 4) else "gold_dk"),
                closed=True,
                cap_start="gold_mid",
                cap_end="gold_hi",
            )

            # Ornate symmetric faceted golden star-cradle wings framing upper, lateral, and lower ruby flanks
            for deg, r_in, r_mid, r_tip, w_in in (
                (-36.0, 0.138, 0.186, 0.230, 0.040),
                (36.0, 0.138, 0.186, 0.230, 0.040),
                (-104.0, 0.140, 0.194, 0.244, 0.044),
                (104.0, 0.140, 0.194, 0.244, 0.044),
                (-148.0, 0.140, 0.194, 0.240, 0.038),
                (148.0, 0.140, 0.194, 0.240, 0.038),
            ):
                ang = math.radians(deg)
                ux, uz = math.sin(ang), math.cos(ang)
                px, pz = math.cos(ang), -math.sin(ang)
                fin_rings = [
                    [
                        Vector((ux * r_in + px * w_in, -0.074, fz + uz * r_in + pz * w_in)),
                        Vector((ux * r_in, -0.098, fz + uz * r_in)),
                        Vector((ux * r_in - px * w_in, -0.074, fz + uz * r_in - pz * w_in)),
                        Vector((ux * r_in, 0.012, fz + uz * r_in)),
                    ],
                    [
                        Vector((ux * r_mid + px * (w_in * 0.64), -0.056, fz + uz * r_mid + pz * (w_in * 0.64))),
                        Vector((ux * r_mid, -0.078, fz + uz * r_mid)),
                        Vector((ux * r_mid - px * (w_in * 0.64), -0.056, fz + uz * r_mid - pz * (w_in * 0.64))),
                        Vector((ux * r_mid, 0.010, fz + uz * r_mid)),
                    ],
                    [
                        Vector((ux * r_tip + px * 0.005, -0.028, fz + uz * r_tip + pz * 0.005)),
                        Vector((ux * r_tip, -0.042, fz + uz * r_tip)),
                        Vector((ux * r_tip - px * 0.005, -0.028, fz + uz * r_tip - pz * 0.005)),
                        Vector((ux * r_tip, 0.008, fz + uz * r_tip)),
                    ],
                ]
                body.loft(
                    fin_rings,
                    lambda k, _i: "gold_hi" if k == 0 else "gold_mid",
                    closed=True,
                    cap_start="gold_mid",
                    cap_end="gold_hi",
                )
            # Crisp bottom golden star-cradle apex point beneath the ruby
            body.cone((0.0, -0.080, cz - 0.236), (0.0, -0.044, cz - 0.296), 0.036, "gold_hi", segs=6, r_tip=0.006)
        else:
            # Solid gold medallion cup seating Joe's flush face plate seamlessly
            body.sphere((0.0, -0.012, cz), 0.148, 0.108, 0.148, "gold_mid", segs=12, rings=8)

            n_bez = 12
            bez_stations = [
                (-0.114, 0.118, 0.118, "gold_hi"),
                (-0.094, 0.150, 0.150, "gold_hi"),
                (-0.052, 0.166, 0.166, "gold_hi"),
                (-0.002, 0.158, 0.158, "gold_mid"),
                (0.044, 0.134, 0.134, "gold_dk"),
            ]
            bez_rings = [
                [
                    Vector((rx_b * math.cos(2 * math.pi * i / n_bez), y_b, cz + rz_b * math.sin(2 * math.pi * i / n_bez)))
                    for i in range(n_bez)
                ]
                for y_b, rx_b, rz_b, _p in bez_stations
            ]
            body.loft(
                bez_rings,
                lambda k, _i: bez_stations[k][3],
                closed=True,
                cap_start="gold_hi",
                cap_end="gold_dk",
            )

            # Iconic Gen-1 Staryu metallic-gold harness: sleek beveled radial strap-spokes
            # radiating symmetrically from the gold medallion cleanly into the star valleys (zero protruding leg cuff!)
            for deg in (-36.0, 36.0, -108.0, 108.0):
                ang = math.radians(deg)
                ux, uz = math.sin(ang), math.cos(ang)
                px, pz = math.cos(ang), -math.sin(ang)
                r0, r1, r2 = 0.122, 0.178, 0.228
                spoke_rings = [
                    [
                        Vector((ux * r0 + px * 0.028, -0.096, cz + uz * r0 + pz * 0.028)),
                        Vector((ux * r0, -0.112, cz + uz * r0)),
                        Vector((ux * r0 - px * 0.028, -0.096, cz + uz * r0 - pz * 0.028)),
                        Vector((ux * r0, -0.020, cz + uz * r0)),
                    ],
                    [
                        Vector((ux * r1 + px * 0.024, -0.068, cz + uz * r1 + pz * 0.024)),
                        Vector((ux * r1, -0.084, cz + uz * r1)),
                        Vector((ux * r1 - px * 0.024, -0.068, cz + uz * r1 - pz * 0.024)),
                        Vector((ux * r1, 0.008, cz + uz * r1)),
                    ],
                    [
                        Vector((ux * r2 + px * 0.014, -0.018, cz + uz * r2 + pz * 0.014)),
                        Vector((ux * r2, -0.028, cz + uz * r2)),
                        Vector((ux * r2 - px * 0.014, -0.018, cz + uz * r2 - pz * 0.014)),
                        Vector((ux * r2, 0.030, cz + uz * r2)),
                    ],
                ]
                body.loft(
                    spoke_rings,
                    lambda k, _i: "gold_hi" if k == 0 else "gold_mid",
                    closed=True,
                    cap_start="gold_hi",
                    cap_end="gold_dk",
                )
            # Twin lower-valley harness struts flanking the ruby core symmetrically
            for sd in (-1.0, 1.0):
                ang = math.radians(sd * 156.0)
                ux, uz = math.sin(ang), math.cos(ang)
                px, pz = math.cos(ang), -math.sin(ang)
                r0, r1, r2 = 0.130, 0.174, 0.208
                strut_rings = [
                    [
                        Vector((ux * r0 + px * 0.020, -0.088, cz + uz * r0 + pz * 0.020)),
                        Vector((ux * r0, -0.102, cz + uz * r0)),
                        Vector((ux * r0 - px * 0.020, -0.088, cz + uz * r0 - pz * 0.020)),
                        Vector((ux * r0, -0.016, cz + uz * r0)),
                    ],
                    [
                        Vector((ux * r1 + px * 0.016, -0.056, cz + uz * r1 + pz * 0.016)),
                        Vector((ux * r1, -0.070, cz + uz * r1)),
                        Vector((ux * r1 - px * 0.016, -0.056, cz + uz * r1 - pz * 0.016)),
                        Vector((ux * r1, 0.010, cz + uz * r1)),
                    ],
                    [
                        Vector((ux * r2 + px * 0.010, -0.012, cz + uz * r2 + pz * 0.010)),
                        Vector((ux * r2, -0.022, cz + uz * r2)),
                        Vector((ux * r2 - px * 0.010, -0.012, cz + uz * r2 - pz * 0.010)),
                        Vector((ux * r2, 0.026, cz + uz * r2)),
                    ],
                ]
                body.loft(
                    strut_rings,
                    lambda k, _i: "gold_hi" if k == 0 else "gold_mid",
                    closed=True,
                    cap_start="gold_hi",
                    cap_end="gold_dk",
                )
            body.tag = "body"

    # --- SINGLE MULTI-FACETED VIVID CRIMSON RUBY CORE MOUNTED CLEANLY BELOW JOE'S FACE ---
    body.tag = "body"
    if is_starmie:
        _faceted_ruby_gem(0.0, -0.108, cz - 0.168, 0.050, 0.058)
    else:
        _faceted_ruby_gem(0.0, -0.106, cz - 0.168, 0.052, 0.062)

    bones = [
        ("Root", None, (0.0, 0.034, 0.14), (0.0, 0.034, cz)),
        ("Body", "Root", (0.0, 0.034, cz), (0.0, 0.034, cz + 0.26)),
        ("Head", "Body", (0.0, 0.034, cz + 0.14), (0.0, 0.034, cz + 0.44)),
        ("Tail", "Body", (0.0, 0.135, cz), (0.0, 0.30, cz)),
        ("Arm.L", "Body", (0.14, 0.034, cz + 0.04), (0.46, 0.034, cz + 0.14)),
        ("Arm.R", "Body", (-0.14, 0.034, cz + 0.04), (-0.46, 0.034, cz + 0.14)),
        ("Leg.L", "Body", (0.08, 0.034, cz - 0.10), (0.28, 0.034, cz - 0.40)),
        ("Leg.R", "Body", (-0.08, 0.034, cz - 0.10), (-0.28, 0.034, cz - 0.40)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="starfish", face_target=flush_c if is_starmie else (0.0, -0.14, cz))


# --------------------------------------------------------------------------------------
# 21. #109 Koffing (v47 porous royal-violet gas mine + beveled craters + fangs + skull)
# --------------------------------------------------------------------------------------
def build_koffing_overhaul(spec: dict):
    c = (0.0, 0.0, 0.50)
    r = 0.296
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra=_KOFFING_PAL_EXTRA,
        face_mode="flush",
        flush_c=c,
        flush_r=(r * 0.992, r * 0.992, r * 0.992),
        flush_scale=(0.64, 0.58),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    L._register_fx("gas", "Body", (0.0, 0.0, 0.48), (0.0, 0.22, 0.58))

    with L.mat_slot(body, "matte"):
        body.tag = "body"
        # Jewel-faceted porous royal-violet gas-mine sphere (22x13 flat-shaded facets)
        body.sphere(c, r, r, r, "gas_royal", segs=22, rings=13)

        # Bristling deeply beveled raised volcanic gas craters around the body (L/R symmetric!)
        for dx, dy, dz, br, lr, vh in (
            (-0.74, 0.10, 0.66, 0.072, 0.088, 0.076),
            (0.74, 0.10, 0.66, 0.072, 0.088, 0.076),
            (0.00, 0.32, 0.95, 0.066, 0.082, 0.070),
            (-0.90, 0.40, -0.16, 0.064, 0.078, 0.066),
            (0.90, 0.40, -0.16, 0.064, 0.078, 0.066),
            (-0.74, -0.32, -0.59, 0.060, 0.074, 0.062),
            (0.74, -0.32, -0.59, 0.060, 0.074, 0.062),
            (0.00, 0.84, -0.54, 0.062, 0.076, 0.064),
            (0.00, 0.96, 0.24, 0.062, 0.076, 0.064),
        ):
            _koffing_volcano_crater(body, c, r, (dx, dy, dz), br, lr, vh)

        # Strictly L/R-symmetric porous pockmark dimples clear of Joe face, fangs, and skull
        for dx, dy, dz, dr in (
            (-0.46, -0.46, 0.76, 0.025),
            (0.46, -0.46, 0.76, 0.025),
            (-0.78, -0.42, 0.46, 0.024),
            (0.78, -0.42, 0.46, 0.024),
            (-0.54, -0.44, -0.72, 0.024),
            (0.54, -0.44, -0.72, 0.024),
            (-0.46, 0.72, 0.52, 0.026),
            (0.46, 0.72, 0.52, 0.026),
            (0.00, -0.12, -0.99, 0.024),
        ):
            _koffing_porous_dimple(body, c, r, (dx, dy, dz), dr)

        _koffing_chin_fangs(body, c, r, 1.04, elev_deg=26.2)
        _koffing_skull_emblem(body, c, r, 1.06)

        # 2 detached floating multi-layered toxic yellow-green smog clouds clearly separated from vents
        body.tag = "fx_a"
        _koffing_smog_cloud(body, (-0.43, 0.06, 0.88), 1.04, flip_x=-1)
        body.tag = "fx_b"
        _koffing_smog_cloud(body, (0.42, 0.05, 0.85), 0.96, flip_x=1)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), c),
        ("Head", "Body", c, (0.0, -0.04, c[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.46), (0.0, 0.34, 0.46)),
        ("Arm.L", "Body", (0.14, 0.0, 0.46), (0.46, 0.08, 0.86)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.46), (-0.46, 0.08, 0.89)),
        ("Leg.L", "Root", (0.14, 0.0, 0.24), (0.14, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.24), (-0.14, 0.0, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


# --------------------------------------------------------------------------------------
# 22. #116 Horsea (v37 plump sky-blue seahorse + webbed dorsal fan + ribbed belly)
# --------------------------------------------------------------------------------------
def build_horsea_overhaul(spec: dict):
    head_c = (0.0, -0.09, 0.675)
    head_r = (0.162, 0.154, 0.140)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "sea_sky": "#55bce8",
            "sea_deep": "#2779b0",
            "sea_ice": "#a2e2fa",
            "sea_belly": "#f6e09a",
            "sea_belly_lt": "#fcf1ca",
            "sea_rib": "#c7ad63",
            "fin_cream": "#f7efcf",
            "fin_cream_hi": "#fcf8e6",
            "fin_rib": "#d8cb9a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sea_sky",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _webbed_fin(
        root_pts,
        tip_pts,
        wave_hint: Vector,
        thick_root: float,
        thick_tip: float,
        pal_fn,
        pal_rim: str,
        rows: int = 5,
        sub: int = 2,
        scallop: float = 0.22,
        wave: float = 0.010,
    ):
        rp = core.catmull(root_pts, samples=sub)
        tp = core.catmull(tip_pts, samples=sub)
        cols = len(rp)
        hint_v = Vector(wave_hint).normalized()
        grid = []
        for r in range(rows + 1):
            s = r / rows
            row = []
            for j in range(cols):
                tj = rp[j] + (tp[j] - rp[j]) * (1.0 - scallop * (0.5 - 0.5 * math.cos(j * math.pi * 2.0 / max(1, sub))))
                p = rp[j].lerp(tj, s)
                across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
                along = tj - rp[j]
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector(hint_v)
                else:
                    n.normalize()
                    if n.dot(hint_v) < 0.0:
                        n = -n
                p = p + n * (math.sin(j * 0.9 + s * 2.2) * wave * s)
                row.append((p, n))
            grid.append(row)
        ht = [0.5 * (thick_root + (thick_tip - thick_root) * (r / rows)) for r in range(rows + 1)]
        top = [[body.vert(p + n * ht[r]) for (p, n) in row] for r, row in enumerate(grid)]
        bot = [[body.vert(p - n * ht[r]) for (p, n) in row] for r, row in enumerate(grid)]
        for r in range(rows):
            for j in range(cols - 1):
                pc = pal_fn(r, j, cols)
                body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), pc)
                body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), pc)
        for j in range(cols - 1):
            body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
            body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_fn(0, j, cols))
        for r in range(rows):
            body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_rim)
            body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_rim)

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Cute protruding tapered WATERTIGHT CLOSED tubular seahorse snout cleanly below Joe's chin
        # (smooth taper -> subtle flared rim -> solid closed convex/beveled nozzle cap, NEVER open/inverted!)
        sn_u, sn_v = Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0))
        sn_prof = [
            (0.42, 0.78, 0.044, 0.040),
            (0.84, 0.80, 0.033, 0.030),
            (1.26, 0.81, 0.025, 0.023),
            (1.68, 0.82, 0.022, 0.020),
            (2.02, 0.83, 0.032, 0.030),
            (2.14, 0.83, 0.036, 0.034),
            (2.19, 0.83, 0.030, 0.028),
            (2.21, 0.83, 0.016, 0.015),
        ]
        sn_rings = [
            core.axis_ring(
                Vector((0.0, head_c[1] - head_r[1] * fy, head_c[2] - head_r[2] * fz)),
                sn_u,
                sn_v,
                rx,
                rz,
                14,
            )
            for fy, fz, rx, rz in sn_prof
        ]
        sn_vr = body.loft(
            sn_rings,
            lambda k, _i: "sea_deep" if k >= 6 else ("sea_ice" if k >= 4 else "sea_sky"),
            closed=True,
            cap_start="sea_sky",
        )
        body.fan(sn_vr[-1], Vector((0.0, head_c[1] - head_r[1] * 2.22, head_c[2] - head_r[2] * 0.83)), "sea_deep", closed=True)

        # Twin cute spiky swept-back cerulean head fins cleanly angled back-and-out behind cheeks
        for side in (1, -1):
            cf_root = [
                (0.056 * side, head_c[1] + 0.03, head_c[2] + 0.068),
                (0.068 * side, head_c[1] + 0.03, head_c[2] + 0.012),
                (0.060 * side, head_c[1] + 0.03, head_c[2] - 0.044),
            ]
            cf_tip = [
                (0.178 * side, head_c[1] + 0.25, head_c[2] + 0.118),
                (0.208 * side, head_c[1] + 0.28, head_c[2] + 0.022),
                (0.172 * side, head_c[1] + 0.23, head_c[2] - 0.068),
            ]
            _webbed_fin(
                cf_root,
                cf_tip,
                Vector((0.62 * side, 0.72, 0.30)),
                0.024,
                0.008,
                lambda r, j, _c: "sea_deep" if r == 0 else ("sea_ice" if r >= 3 and j % 2 == 1 else "sea_sky"),
                "sea_deep",
                rows=4,
                sub=2,
                scallop=0.26,
                wave=0.008,
            )
            for r_pt, t_pt in zip(cf_root, cf_tip):
                body.cone(r_pt, Vector(r_pt).lerp(Vector(t_pt), 1.05), 0.013, "sea_deep", segs=6)

    # Smooth organic S-curved cerulean seahorse body + slender neck + tightly-coiled spiral tail
    ctrl = [
        (0.0, -0.055, head_c[2] - 0.095),
        (0.0, -0.065, 0.44),
        (0.0, -0.035, 0.28),
        (0.0, 0.09, 0.15),
        (0.0, 0.24, 0.11),
        (0.0, 0.36, 0.18),
        (0.0, 0.35, 0.30),
        (0.0, 0.25, 0.32),
        (0.0, 0.20, 0.24),
        (0.0, 0.25, 0.19),
    ]
    rads = [0.086, 0.150, 0.162, 0.120, 0.084, 0.060, 0.044, 0.032, 0.022, 0.014]

    def _horsea_belly_pal(k: int, _i: int, c_mid: Vector, p_mid: Vector) -> str:
        if 6 <= k <= 24:
            n = (p_mid - c_mid).normalized()
            # Strictly L/R symmetric front arc check
            if abs(n.x) < 0.68 and n.y < -0.16:
                return "sea_rib" if k in (8, 12, 16, 20, 24) else "sea_belly"
        return "sea_sky"

    with L.mat_slot(body, "matte"):
        pts, _ = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=24,
            samples=7,
            tag_fn=lambda t: "tail" if t > 0.54 else "body",
            cap_start="sea_sky",
            cap_end="sea_sky",
            pal_pos_fn=_horsea_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.54)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.26, b_a="Body", b_b="Tail")

        # Flush sculpted grooved pale-cream belly segments curving seamlessly along front (-Y) arc
        body.tag = "body"
        rv_pts = core.catmull([Vector((r, r, 0.0)) for r in rads], samples=7)
        x_ax = Vector((1.0, 0.0, 0.0))
        for idx_s in (9, 13, 17, 21, 25, 29):
            cp = pts[idx_s]
            rr = rv_pts[idx_s].x
            tan = (pts[min(idx_s + 1, len(pts) - 1)] - pts[max(idx_s - 1, 0)]).normalized()
            fwd = x_ax.cross(tan).normalized()
            if fwd.y > 0.0:
                fwd = -fwd
            rib_rings = []
            for t_off, dr_off in ((-0.017, -0.014), (-0.009, 0.006), (0.009, 0.007), (0.017, -0.014)):
                ring = []
                for i in range(13):
                    ang = -0.78 + 1.56 * i / 12.0
                    rad = rr + dr_off
                    p_loc = cp + tan * t_off + x_ax * (math.sin(ang) * rad) + fwd * (math.cos(ang) * rad)
                    ring.append(p_loc)
                rib_rings.append(ring)
            body.loft(
                rib_rings,
                lambda k, _i: "sea_rib" if k in (0, 2) else "sea_belly_lt",
                closed=False,
                cap_start="sea_rib",
                cap_end="sea_rib",
            )

        # Adorable wide ribbed translucent-cream dorsal fan fin solidly seated on Horsea's back!
        d_root = [
            (0.0, 0.01, 0.51),
            (0.0, 0.04, 0.44),
            (0.0, 0.07, 0.36),
            (0.0, 0.10, 0.28),
        ]
        d_tip = [
            (0.0, 0.28, 0.65),
            (0.0, 0.39, 0.54),
            (0.0, 0.41, 0.39),
            (0.0, 0.33, 0.26),
        ]
        _webbed_fin(
            d_root,
            d_tip,
            Vector((1.0, 0.0, 0.0)),
            0.028,
            0.008,
            lambda r, j, _c: "sea_ice" if r == 0 else ("fin_rib" if j % 2 == 0 else "fin_cream_hi"),
            "fin_rib",
            rows=6,
            sub=3,
            scallop=0.14,
            wave=0.012,
        )
        # Sculpted radial fin rays along dorsal fan fin
        for r_pt, t_pt in zip(d_root, d_tip):
            L.catmull_tube(
                body,
                [r_pt, Vector(r_pt).lerp(Vector(t_pt), 0.55), Vector(r_pt).lerp(Vector(t_pt), 0.96)],
                [(0.014, 0.014), (0.009, 0.009), (0.004, 0.004)],
                segs=6,
                samples=2,
                pal_fn="fin_rib",
                cap_start="sea_deep",
                cap_end="fin_cream_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.05, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, -0.05, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.35, 0.18)),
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
# 23. #117 Seadra (v37 armored cerulean dragon-seahorse + 3D barbed wings + ribbed armor)
# --------------------------------------------------------------------------------------
def build_seadra_overhaul(spec: dict):
    head_c = (0.0, -0.10, 0.74)
    head_r = (0.166, 0.158, 0.142)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "sd_ceru": "#347ed4",
            "sd_deep": "#1b4b8e",
            "sd_aqua": "#64b0ec",
            "sd_fin": "#f4eccb",
            "sd_fin_hi": "#fbf6e0",
            "sd_fin_rib": "#cec294",
            "sd_cream": "#ede2b8",
            "sd_cream_lt": "#f8f2d8",
            "sd_rib": "#b5a67a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sd_ceru",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _dragon_web(
        root_pts,
        tip_pts,
        camber_hint: Vector,
        thick_root: float,
        thick_tip: float,
        pal_fn,
        pal_rim: str,
        rows: int = 5,
        sub: int = 3,
        scallop: float = 0.26,
        arch: float = 0.024,
        flip_faces: bool = False,
    ):
        rp = core.catmull(root_pts, samples=sub)
        tp = core.catmull(tip_pts, samples=sub)
        cols = len(rp)
        hint_v = Vector(camber_hint).normalized()
        grid = []
        for r in range(rows + 1):
            s = r / rows
            row = []
            for j in range(cols):
                tj = rp[j] + (tp[j] - rp[j]) * (1.0 - scallop * (0.5 - 0.5 * math.cos(j * math.pi * 2.0 / max(1, sub))))
                p = rp[j].lerp(tj, s)
                across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
                along = tj - rp[j]
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector(hint_v)
                else:
                    n.normalize()
                    if n.dot(hint_v) < 0.0:
                        n = -n
                p = p + n * (arch * math.sin(math.pi * s))
                row.append((p, n))
            grid.append(row)
        ht = [0.5 * (thick_root + (thick_tip - thick_root) * (r / rows)) for r in range(rows + 1)]
        top = [[body.vert(p + n * ht[r]) for (p, n) in row] for r, row in enumerate(grid)]
        bot = [[body.vert(p - n * ht[r]) for (p, n) in row] for r, row in enumerate(grid)]
        for r in range(rows):
            for j in range(cols - 1):
                pc = pal_fn(r, j, cols)
                if flip_faces:
                    body.face((top[r][j], top[r + 1][j], top[r + 1][j + 1], top[r][j + 1]), pc)
                    body.face((bot[r][j], bot[r][j + 1], bot[r + 1][j + 1], bot[r + 1][j]), pc)
                else:
                    body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), pc)
                    body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), pc)
        for j in range(cols - 1):
            if flip_faces:
                body.face((top[rows][j], bot[rows][j], bot[rows][j + 1], top[rows][j + 1]), pal_rim)
                body.face((top[0][j], top[0][j + 1], bot[0][j + 1], bot[0][j]), pal_fn(0, j, cols))
            else:
                body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
                body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_fn(0, j, cols))
        for r in range(rows):
            if flip_faces:
                body.face((top[r][0], bot[r][0], bot[r + 1][0], top[r + 1][0]), pal_rim)
                body.face((top[r][cols - 1], top[r + 1][cols - 1], bot[r + 1][cols - 1], bot[r][cols - 1]), pal_rim)
            else:
                body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_rim)
                body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_rim)

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Sleek elongated tapered WATERTIGHT CLOSED tubular dragon snout cleanly below Joe's chin
        # (smooth tapered shaft -> flared dragon nozzle lip -> solid closed bevel cap, NEVER open/inverted!)
        sn_u, sn_v = Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0))
        sn_prof = [
            (0.44, 0.78, 0.044, 0.040),
            (0.88, 0.80, 0.034, 0.031),
            (1.34, 0.81, 0.027, 0.025),
            (1.82, 0.82, 0.024, 0.022),
            (2.22, 0.83, 0.031, 0.029),
            (2.38, 0.83, 0.037, 0.035),
            (2.43, 0.83, 0.031, 0.029),
            (2.45, 0.83, 0.017, 0.016),
        ]
        sn_rings = [
            core.axis_ring(
                Vector((0.0, head_c[1] - head_r[1] * fy, head_c[2] - head_r[2] * fz)),
                sn_u,
                sn_v,
                rx,
                rz,
                14,
            )
            for fy, fz, rx, rz in sn_prof
        ]
        sn_vr = body.loft(
            sn_rings,
            lambda k, _i: "sd_deep" if k >= 6 else ("sd_aqua" if k >= 4 else "sd_ceru"),
            closed=True,
            cap_start="sd_ceru",
        )
        body.fan(sn_vr[-1], Vector((0.0, head_c[1] - head_r[1] * 2.46, head_c[2] - head_r[2] * 0.83)), "sd_deep", closed=True)

        # Dramatic swept-back spiked cobalt-blue cheek crest fins deeply seated in skull
        for side in (1, -1):
            cf_root = [
                (0.054 * side, head_c[1] + 0.03, head_c[2] + 0.072),
                (0.066 * side, head_c[1] + 0.03, head_c[2] + 0.012),
                (0.060 * side, head_c[1] + 0.03, head_c[2] - 0.052),
            ]
            cf_mid = [
                (0.140 * side, head_c[1] + 0.17, head_c[2] + 0.135),
                (0.165 * side, head_c[1] + 0.20, head_c[2] + 0.024),
                (0.135 * side, head_c[1] + 0.17, head_c[2] - 0.074),
            ]
            cf_tip = [
                (0.228 * side, head_c[1] + 0.31, head_c[2] + 0.190),
                (0.262 * side, head_c[1] + 0.35, head_c[2] + 0.040),
                (0.210 * side, head_c[1] + 0.29, head_c[2] - 0.100),
            ]
            _dragon_web(
                cf_root,
                [Vector(m).lerp(Vector(t), 0.78) for m, t in zip(cf_mid, cf_tip)],
                Vector((0.64 * side, 0.68, 0.36)),
                0.026,
                0.009,
                lambda r, j, _c: "sd_deep" if r == 0 else ("sd_aqua" if r >= 3 and j % 2 == 1 else "sd_ceru"),
                "sd_deep",
                rows=4,
                sub=2,
                scallop=0.28,
                arch=0.014,
                flip_faces=(side == -1),
            )
            for r_pt, m_pt, t_pt in zip(cf_root, cf_mid, cf_tip):
                L.catmull_tube(
                    body,
                    [r_pt, m_pt, t_pt],
                    [(0.018, 0.018), (0.012, 0.012), (0.004, 0.004)],
                    segs=7,
                    samples=2,
                    pal_fn="sd_deep",
                    cap_start="sd_deep",
                    cap_end="sd_deep",
                )

        # Dramatic 3-spined swept-back dragon crown crest deeply seated in top of skull
        crown_roots = [
            (-0.040, head_c[1] + 0.02, head_c[2] + 0.068),
            (0.0, head_c[1] + 0.01, head_c[2] + 0.072),
            (0.040, head_c[1] + 0.02, head_c[2] + 0.068),
        ]
        crown_mids = [
            (-0.088, head_c[1] + 0.17, head_c[2] + 0.195),
            (0.0, head_c[1] + 0.16, head_c[2] + 0.225),
            (0.088, head_c[1] + 0.17, head_c[2] + 0.195),
        ]
        crown_tips = [
            (-0.135, head_c[1] + 0.31, head_c[2] + 0.270),
            (0.0, head_c[1] + 0.31, head_c[2] + 0.305),
            (0.135, head_c[1] + 0.31, head_c[2] + 0.270),
        ]
        _dragon_web(
            crown_roots,
            [Vector(m).lerp(Vector(t), 0.72) for m, t in zip(crown_mids, crown_tips)],
            Vector((0.0, -0.82, 0.56)),
            0.026,
            0.009,
            lambda r, _j, _c: "sd_deep" if r <= 1 else "sd_ceru",
            "sd_deep",
            rows=4,
            sub=2,
            scallop=0.26,
            arch=0.012,
        )
        for r_pt, m_pt, t_pt in zip(crown_roots, crown_mids, crown_tips):
            L.catmull_tube(
                body,
                [r_pt, m_pt, t_pt],
                [(0.020, 0.020), (0.013, 0.013), (0.004, 0.004)],
                segs=7,
                samples=2,
                pal_fn="sd_deep",
                cap_start="sd_deep",
                cap_end="sd_deep",
            )

    # Proud S-arched cobalt-blue body + slender neck + dramatically curled tight spiral tail
    ctrl = [
        (0.0, -0.06, head_c[2] - 0.095),
        (0.0, -0.075, 0.47),
        (0.0, -0.04, 0.29),
        (0.0, 0.09, 0.15),
        (0.0, 0.25, 0.11),
        (0.0, 0.38, 0.19),
        (0.0, 0.36, 0.32),
        (0.0, 0.25, 0.34),
        (0.0, 0.20, 0.24),
        (0.0, 0.26, 0.19),
    ]
    rads = [0.090, 0.162, 0.174, 0.128, 0.088, 0.064, 0.046, 0.034, 0.024, 0.015]

    def _seadra_belly_pal(k: int, _i: int, c_mid: Vector, p_mid: Vector) -> str:
        if 6 <= k <= 23:
            n = (p_mid - c_mid).normalized()
            if abs(n.x) < 0.68 and n.y < -0.16:
                return "sd_rib" if k in (8, 12, 16, 20, 23) else "sd_cream"
        return "sd_ceru"

    with L.mat_slot(body, "matte"):
        pts, _ = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=24,
            samples=7,
            tag_fn=lambda t: "tail" if t > 0.52 else "body",
            cap_start="sd_ceru",
            cap_end="sd_ceru",
            pal_pos_fn=_seadra_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.52)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.28, b_a="Body", b_b="Tail")

        # Flush armored cream ridged belly plates curving cleanly from chest into spiral tail (strictly L/R symmetric)
        body.tag = "body"
        rv_pts = core.catmull([Vector((r, r, 0.0)) for r in rads], samples=7)
        x_ax = Vector((1.0, 0.0, 0.0))
        for idx_s in (8, 12, 16, 20, 24, 28):
            cp = pts[idx_s]
            rr = rv_pts[idx_s].x
            tan = (pts[min(idx_s + 1, len(pts) - 1)] - pts[max(idx_s - 1, 0)]).normalized()
            fwd = x_ax.cross(tan).normalized()
            if fwd.y > 0.0:
                fwd = -fwd
            p_rings = []
            for t_off, dr_off in ((-0.018, -0.014), (-0.010, 0.007), (0.010, 0.008), (0.018, -0.014)):
                ring = []
                for i in range(13):
                    ang = -0.80 + 1.60 * i / 12.0
                    rad = rr + dr_off
                    p_loc = cp + tan * t_off + x_ax * (math.sin(ang) * rad) + fwd * (math.cos(ang) * rad)
                    ring.append(p_loc)
                p_rings.append(ring)
            body.loft(
                p_rings,
                lambda k, _i: "sd_rib" if k in (0, 2) else "sd_cream_lt",
                closed=False,
                cap_start="sd_rib",
                cap_end="sd_rib",
            )

        # Curved dragon tail spikes along outer ridge of coiled spiral tail
        body.tag = "tail"
        for sp_base, sp_mid, sp_tip in (
            ((0.0, 0.25, 0.13), (0.0, 0.33, 0.07), (0.0, 0.40, 0.05)),
            ((0.0, 0.36, 0.16), (0.0, 0.44, 0.14), (0.0, 0.50, 0.16)),
            ((0.0, 0.38, 0.28), (0.0, 0.46, 0.33), (0.0, 0.50, 0.39)),
            ((0.0, 0.28, 0.33), (0.0, 0.31, 0.41), (0.0, 0.29, 0.47)),
        ):
            L.curved_blade(body, sp_base, sp_mid, sp_tip, 0.042, 0.030, 0.020, "sd_deep", "sd_ceru", up_hint=Vector((1, 0, 0)))

        # Crisp spiky multi-rayed translucent-cream pectoral/dorsal dragon fins sweeping backward!
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            w_roots = [
                (0.044 * side, 0.02, 0.60),
                (0.056 * side, 0.04, 0.53),
                (0.058 * side, 0.06, 0.46),
                (0.048 * side, 0.08, 0.39),
            ]
            w_mids = [
                (0.160 * side, 0.24, 0.72),
                (0.188 * side, 0.28, 0.59),
                (0.175 * side, 0.28, 0.46),
                (0.140 * side, 0.25, 0.34),
            ]
            w_tips = [
                (0.275 * side, 0.45, 0.82),
                (0.315 * side, 0.50, 0.63),
                (0.285 * side, 0.48, 0.44),
                (0.215 * side, 0.40, 0.29),
            ]
            _dragon_web(
                w_roots,
                [Vector(m).lerp(Vector(t), 0.84) for m, t in zip(w_mids, w_tips)],
                Vector((0.66 * side, 0.68, 0.32)),
                0.030,
                0.010,
                lambda r, j, _c: "sd_ceru" if r == 0 else ("sd_fin_rib" if j % 2 == 0 else "sd_fin_hi"),
                "sd_fin_rib",
                rows=5,
                sub=3,
                scallop=0.24,
                arch=0.020,
                flip_faces=(side == -1),
            )
            # 4 crisp spiky cobalt/cream fin rays sweeping through the translucent-cream web
            for r_pt, m_pt, t_pt in zip(w_roots, w_mids, w_tips):
                L.catmull_tube(
                    body,
                    [r_pt, m_pt, t_pt],
                    [(0.022, 0.020), (0.014, 0.013), (0.004, 0.004)],
                    segs=8,
                    samples=3,
                    pal_fn=lambda k, _i: "sd_deep" if k >= 4 else "sd_ceru",
                    cap_start="sd_ceru",
                    cap_end="sd_deep",
                )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.36, 0.21)),
        ("Arm.L", "Body", (0.05, 0.04, 0.46), (0.28, 0.42, 0.52)),
        ("Arm.R", "Body", (-0.05, 0.04, 0.46), (-0.28, 0.42, 0.52)),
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
# 24. #122 Mr. Mime (v37 plump pale-rose-white mime + jagged jester horns + wall gloves)
# --------------------------------------------------------------------------------------
def build_mrmime_overhaul(spec: dict):
    """Gen-1 Mr. Mime (#122 Mrmimejoe) expressive pantomime jester:
    plump pale-rose head with twin dramatic curved 3D royal-blue jester hair-cones
    sweeping outward from both temples, rosy pink cheek dots flanking Joe's face,
    plump white spherical torso with a bold glossy crimson center belly dot
    (strictly L/R symmetric), prominent rosy-pink shoulder & hip spheres, sleek
    white arms ending in large expressive 5-finger white-gloved mime hands held
    forward/outward pressing an invisible wall, and upturned curled-toe royal-blue
    jester shoes.
    """
    head_c = (0.0, -0.025, 0.830)
    head_r = (0.166, 0.156, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "mm_rose": "#f8dce6",
            "mm_ivory": "#f8f9fc",
            "mm_crimson": "#e2406d",
            "mm_pink": "#ef5d88",
            "mm_royal": "#244b7d",
            "mm_royal_hi": "#3566a0",
            "mm_royal_dk": "#183459",
            "mm_glove_sh": "#dce3ee",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="mm_rose",
        sculpt_rim=None,
        sculpt_scale=(0.72, 0.68),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    # Twin dramatic curved 3D royal-blue jester hair-cones + rosy pink cheek dots
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Primary sweeping curved 3D jester hair-cone deeply seated inside temple
            horn_pts = [
                Vector((0.088 * side, head_c[1] + 0.012, head_c[2] + 0.036)),
                Vector((0.175 * side, head_c[1] + 0.024, head_c[2] + 0.068)),
                Vector((0.275 * side, head_c[1] + 0.044, head_c[2] + 0.118)),
                Vector((0.368 * side, head_c[1] + 0.062, head_c[2] + 0.184)),
                Vector((0.415 * side, head_c[1] + 0.072, head_c[2] + 0.242)),
                Vector((0.388 * side, head_c[1] + 0.068, head_c[2] + 0.272)),
            ]
            L.catmull_tube(
                body,
                horn_pts,
                [(0.074, 0.056), (0.094, 0.068), (0.086, 0.060), (0.060, 0.044), (0.032, 0.024), (0.008, 0.007)],
                segs=10,
                samples=2,
                pal_fn=lambda k, i: "mm_royal_hi" if i in (1, 2, 3) else ("mm_royal_dk" if k <= 1 else "mm_royal"),
                cap_start="mm_royal_dk",
                cap_end="mm_royal_hi",
            )
            # Secondary smaller lower temple jester-cone tuft tucked cleanly into cone root
            tuft_pts = [
                Vector((0.105 * side, head_c[1] + 0.016, head_c[2] - 0.010)),
                Vector((0.195 * side, head_c[1] + 0.032, head_c[2] + 0.008)),
                Vector((0.265 * side, head_c[1] + 0.046, head_c[2] + 0.036)),
            ]
            L.catmull_tube(
                body,
                tuft_pts,
                [(0.056, 0.048), (0.052, 0.042), (0.008, 0.007)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "mm_royal_dk" if k == 0 else "mm_royal",
                cap_start="mm_royal_dk",
                cap_end="mm_royal_hi",
            )

    with L.mat_slot(body, "gloss"):
        # Rosy pink sculpted cheek dots cleanly seated flanking Joe's face (zero face clipping!)
        for side in (1, -1):
            body.sphere((0.114 * side, head_c[1] - 0.104, head_c[2] - 0.030), 0.042, 0.024, 0.042, "mm_pink", segs=12, rings=7)

    # Plump white spherical torso + bold glossy crimson center belly dot + rosy shoulder/hip spheres
    body.tag = "body"
    hip_z, top_z = 0.295, 0.695
    segs = 22
    torso = core.Sec(
        [
            (hip_z - 0.025, 0.00, 0.165, 0.155, 0.160),
            (hip_z + 0.055, -0.004, 0.228, 0.214, 0.218),
            (hip_z + 0.145, -0.010, 0.258, 0.242, 0.246),
            (hip_z + 0.235, -0.014, 0.254, 0.236, 0.240),
            (hip_z + 0.315, -0.018, 0.210, 0.194, 0.200),
            (hip_z + 0.370, -0.022, 0.140, 0.130, 0.135),
            (top_z, -0.025, 0.072, 0.068, 0.072),
        ],
        pf=0.98,
        pb=0.98,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, segs) for z in torso.z], lambda _k, _i: "mm_ivory", closed=True, cap_start="mm_ivory", cap_end="mm_ivory")
        L.neck_bridge(body, (0.0, -0.025, top_z - 0.015), 0.064, 0.060, head_c, (1, 1, 1), "mm_rose", head_r=head_r)

    with L.mat_slot(body, "gloss"):
        # Bold glossy crimson center belly dot (strictly L/R symmetric at x=0)
        spot_cz = hip_z + 0.195
        spot_fy = torso.front_y(0.0, spot_cz)
        body.sphere((0.0, spot_fy + 0.044, spot_cz), 0.112, 0.068, 0.112, "mm_crimson", segs=18, rings=10)

        # Prominent rosy-pink/crimson spherical shoulder joints & hip spheres
        for side in (1, -1):
            body.sphere((0.228 * side, -0.01, 0.605), 0.108, 0.104, 0.104, "mm_crimson", segs=16, rings=10)
            body.sphere((0.165 * side, 0.00, hip_z + 0.015), 0.102, 0.098, 0.098, "mm_crimson", segs=14, rings=9)

    # Sleek white legs, rosy knee spheres & classic upturned curled-toe royal-blue jester shoes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip_p = Vector((0.165 * side, 0.00, hip_z + 0.015))
        knee_p = Vector((0.246 * side, -0.075, 0.195))
        ank_p = Vector((0.218 * side, 0.005, 0.064))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [hip_p, knee_p, ank_p],
                [(0.062, 0.058), (0.054, 0.052), (0.050, 0.048)],
                segs=10,
                samples=2,
                pal_fn="mm_ivory",
                cap_start="mm_ivory",
                cap_end="mm_royal",
            )
            yaw = math.radians(24.0 * side)
            cy, sy = math.cos(yaw), math.sin(yaw)

            def shoe_pt(lx: float, ly: float, lz: float) -> Vector:
                return Vector((
                    ank_p.x + lx * cy - ly * sy,
                    ank_p.y + lx * sy + ly * cy,
                    lz,
                ))

            # Plump sculpted royal-blue jester shoe body with flat grounded sole
            shoe_rings = []
            for ly_s, lz_s, rx_s, rz_s in (
                (0.086, 0.044, 0.058, 0.038),
                (0.025, 0.052, 0.072, 0.046),
                (-0.048, 0.048, 0.068, 0.044),
                (-0.118, 0.042, 0.054, 0.034),
            ):
                ring = []
                for i in range(10):
                    th = 2.0 * math.pi * i / 10.0
                    pz = max(0.006, lz_s + math.sin(th) * rz_s)
                    px = math.cos(th) * rx_s
                    ring.append(shoe_pt(px, ly_s, pz))
                shoe_rings.append(ring)
            body.loft(
                shoe_rings,
                lambda k, i: "mm_royal_dk" if i >= 6 else ("mm_royal_hi" if i in (1, 2) else "mm_royal"),
                closed=True,
                cap_start="mm_royal_dk",
                cap_end="mm_royal",
            )
            body.sphere((ank_p.x, ank_p.y, 0.076), 0.060, 0.060, 0.028, "mm_royal", segs=10, rings=5)

            # Classic upturned curled-toe royal-blue jester tip
            curl_pts = [
                shoe_pt(0.0, -0.105, 0.040),
                shoe_pt(0.0, -0.188, 0.056),
                shoe_pt(0.0, -0.242, 0.115),
                shoe_pt(0.0, -0.218, 0.174),
                shoe_pt(0.0, -0.166, 0.176),
                shoe_pt(0.0, -0.152, 0.142),
            ]
            L.catmull_tube(
                body,
                curl_pts,
                [(0.048, 0.042), (0.038, 0.034), (0.028, 0.026), (0.021, 0.020), (0.015, 0.015), (0.008, 0.008)],
                segs=8,
                samples=2,
                pal_fn="mm_royal",
                cap_start="mm_royal",
                cap_end="mm_royal_hi",
            )
        with L.mat_slot(body, "gloss"):
            body.sphere(knee_p, 0.068, 0.068, 0.066, "mm_crimson", segs=14, rings=8)

    # Sleek white arms ending in expressive large 5-finger white-gloved mime hands pressing an invisible wall
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_root = Vector((0.165 * side, -0.01, 0.605))
        sh = Vector((0.232 * side, -0.01, 0.605))
        el = Vector((0.405 * side, -0.055, 0.525))
        wr = Vector((0.460 * side, -0.225, 0.670))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh_root, sh, el, wr],
                [(0.058, 0.056), (0.058, 0.056), (0.052, 0.050), (0.052, 0.050)],
                segs=10,
                samples=2,
                pal_fn="mm_ivory",
                cap_start="mm_ivory",
                cap_end="mm_glove_sh",
            )
            # Flared white mime-glove cuff collar + broad palm pressing forward (-Y invisible wall)
            cuff_p0 = wr + Vector((-0.006 * side, 0.024, -0.020))
            cuff_p1 = wr + Vector((0.004 * side, -0.010, 0.008))
            L.catmull_tube(
                body,
                [cuff_p0, cuff_p1],
                [(0.064, 0.056), (0.074, 0.060)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "mm_glove_sh" if k == 0 else "mm_ivory",
                cap_start="mm_glove_sh",
                cap_end="mm_ivory",
            )
            palm_c = wr + Vector((0.008 * side, -0.026, 0.044))
            body.sphere(palm_c, 0.098, 0.046, 0.096, "mm_ivory", segs=14, rings=8)

            # Articulated splayed white-gloved thumb pointing inward-up against barrier
            th_p0 = palm_c + Vector((-0.062 * side, -0.004, 0.008))
            th_p1 = palm_c + Vector((-0.108 * side, -0.010, 0.042))
            th_p2 = palm_c + Vector((-0.140 * side, -0.014, 0.078))
            L.catmull_tube(
                body,
                [th_p0, th_p1, th_p2],
                [(0.032, 0.028), (0.029, 0.026), (0.027, 0.024)],
                segs=8,
                samples=2,
                pal_fn="mm_ivory",
                cap_start="mm_ivory",
                cap_end="mm_ivory",
            )
            body.sphere(th_p2, 0.030, 0.026, 0.030, "mm_ivory", segs=8, rings=5)

            # 4 large expressive splayed white-gloved fingers pressed cleanly against the invisible wall
            for f_ang, f_len in ((-0.45, 0.108), (-0.15, 0.122), (0.16, 0.118), (0.45, 0.102)):
                fx = math.sin(f_ang) * 0.078 + 0.010 * side
                fz = math.cos(f_ang) * 0.078
                f_p0 = palm_c + Vector((fx * 0.65, -0.004, fz * 0.65))
                f_p1 = palm_c + Vector((fx * (0.65 + f_len * 4.2), -0.008, fz * (0.65 + f_len * 4.2)))
                f_p2 = palm_c + Vector((fx * (0.65 + f_len * 8.2), -0.012, fz * (0.65 + f_len * 8.2)))
                L.catmull_tube(
                    body,
                    [f_p0, f_p1, f_p2],
                    [(0.031, 0.028), (0.028, 0.025), (0.026, 0.023)],
                    segs=8,
                    samples=2,
                    pal_fn="mm_ivory",
                    cap_start="mm_ivory",
                    cap_end="mm_ivory",
                )
                body.sphere(f_p2, 0.028, 0.024, 0.028, "mm_ivory", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.025, top_z)),
        ("Head", "Body", (0.0, -0.025, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.38), (0.0, 0.30, 0.38)),
        ("Arm.L", "Body", (0.165, -0.01, 0.605), (0.460, -0.225, 0.670)),
        ("Arm.R", "Body", (-0.165, -0.01, 0.605), (-0.460, -0.225, 0.670)),
        ("Leg.L", "Root", (0.165, 0.0, hip_z), (0.218, 0.005, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, hip_z), (-0.218, 0.005, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_goldeen_overhaul(spec: dict):
    """Ethereal high-detail Gen-1 Goldeen koi princess: plump pearlescent snowy-white teardrop
    body with crisp L/R-symmetric vermilion-orange koi markings, sculpted fluted ivory horn
    deeply seated, cute twin-lobed rosy-pink fish lips below Joe's chin, and lush undulating
    fluted translucent-pearl bridal-veil dorsal, pectoral, pelvic & double-lobed flowing tail fins.
    """
    z_lift = 0.06
    flush_c = (0.0, -0.20, 0.48 + z_lift)
    flush_r = (0.214, 0.190, 0.204)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "coral_lip_hi": "#f882a2",
            "coral_lip_dk": "#e06284",
            "coral_cleft": "#a33352",
            "koi_vermilion": "#f2561d",
            "fin_coral": "#ff8752",
            "pearl_white": "#ffffff",
            "veil_pearl": "#f4f7ff",
            "horn_hi": "#fffcf4",
            "horn_grv": "#e6dac0",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.58, 0.54),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.017,
    )

    body.tag = "body"

    def koi_pal(center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        y = pos.y
        # Smooth continuous vermilion-orange koi crown -> dorsal saddle -> tail peduncle (clean curve, zero jagged patches)
        if y < flush_c[1] - 0.02:
            return "pearl_white"
        z_thresh = 0.25 + 0.34 * (nrm.x ** 2) * max(0.0, 1.0 - (y + 0.10) * 3.8) - 0.58 * max(0.0, y - 0.01)
        if nrm.z > z_thresh or y >= 0.265:
            return "koi_vermilion"
        return "pearl_white"

    # Seamless unified plump pearlescent snowy-white teardrop koi head + torso
    r_b = 0.256
    ctrl_fish = [
        flush_c,
        (0.0, -0.02, 0.466 + z_lift),
        (0.0, 0.14, 0.442 + z_lift),
        (0.0, 0.31, 0.425 + z_lift),
        (0.0, 0.41, 0.425 + z_lift),
    ]
    rads_fish = [
        (flush_r[0], flush_r[2]),
        (r_b, r_b * 1.04),
        (r_b * 0.78, r_b * 0.85),
        (0.092, 0.108),
        (0.052, 0.066),
    ]
    _koi_unified_body(
        body,
        flush_c,
        flush_r,
        ctrl_fish,
        rads_fish,
        koi_pal,
        segs=36,
        front_rings=9,
        rear_samples=8,
    )

    # Sculpted faceted ivory forehead horn deeply seated + cute twin-lobed rosy-pink fish lips below chin
    with L.mat_slot(body, "gloss"):
        _sculpt_koi_horn(
            body,
            [
                Vector((0.0, flush_c[1] + 0.012, flush_c[2] + flush_r[2] * 0.36)),
                Vector((0.0, flush_c[1] - 0.044, flush_c[2] + flush_r[2] * 0.86)),
                Vector((0.0, flush_c[1] - 0.098, flush_c[2] + flush_r[2] + 0.092)),
                Vector((0.0, flush_c[1] - 0.140, flush_c[2] + flush_r[2] + 0.184)),
                Vector((0.0, flush_c[1] - 0.172, flush_c[2] + flush_r[2] + 0.248)),
            ],
            [0.052, 0.042, 0.028, 0.014, 0.004],
            "horn_hi",
            "horn_grv",
            flutes=8,
            flute_amp=0.05,
            twist_turns=0.0,
            segs=10,
            samples=3,
        )
        body.sphere((0.0, flush_c[1] - 0.038, flush_c[2] + flush_r[2] * 0.88), 0.046, 0.046, 0.034, "horn_grv", segs=10, rings=5)
        _sculpt_koi_lips(body, flush_c, flush_r, "coral_lip_hi", "coral_lip_dk", "coral_cleft", scale=0.98)

    def _dorsal_pal(r: int, j: int, cols: int, rows: int) -> str:
        if r == 0:
            return "koi_vermilion"
        if r == 1:
            return "fin_coral"
        return "veil_pearl" if (r >= rows - 2 or j % 4 == 0) else "pearl_white"

    def _pectoral_pal(r: int, j: int, cols: int, rows: int) -> str:
        u = j / max(1, cols - 1)
        if r == 0 or (r == 1 and u < 0.56):
            return "koi_vermilion"
        if r == 1 or (r == 2 and u < 0.44):
            return "fin_coral"
        return "veil_pearl" if (r >= rows - 2 or j % 4 == 0) else "pearl_white"

    def _tail_pal(r: int, j: int, cols: int, rows: int) -> str:
        u = j / max(1, cols - 1)
        v = r / max(1, rows - 1)
        # Radiating vermilion-orange flame streaks inside the translucent-pearl bridal-veil tail
        flame = 0.22 + 0.36 * math.exp(-((u - 0.24) / 0.13) ** 2) + 0.36 * math.exp(-((u - 0.76) / 0.13) ** 2)
        if v < flame * 0.62:
            return "koi_vermilion"
        if v < flame:
            return "fin_coral"
        return "veil_pearl" if (r >= rows - 2 or j % 4 == 0) else "pearl_white"

    # Lush undulating fluted bridal-veil dorsal fin rising gracefully behind the horn
    with L.mat_slot(body, "gloss"):
        d_root = [
            (0.0, -0.09, 0.64 + z_lift),
            (0.0, 0.03, 0.63 + z_lift),
            (0.0, 0.15, 0.59 + z_lift),
            (0.0, 0.27, 0.52 + z_lift),
        ]
        d_mid = [
            (0.0, -0.04, 0.79 + z_lift),
            (0.0, 0.10, 0.84 + z_lift),
            (0.0, 0.24, 0.78 + z_lift),
            (0.0, 0.35, 0.65 + z_lift),
        ]
        d_tip = [
            (0.0, 0.02, 0.90 + z_lift),
            (0.0, 0.17, 0.96 + z_lift),
            (0.0, 0.34, 0.88 + z_lift),
            (0.0, 0.45, 0.71 + z_lift),
        ]
        _sculpt_koi_veil_fin(
            body,
            d_root,
            d_mid,
            d_tip,
            Vector((1.0, 0.0, 0.0)),
            0.026,
            0.007,
            _dorsal_pal,
            "pearl_white",
            side=1,
            rows=7,
            sub=3,
            wave_amp=0.032,
            wave_cycles=3.0,
            lobes=3,
            lobe_amp=0.08,
            ray_pleat=0.004,
            ray_count=5,
        )

        # Lush sweeping bridal-veil pectoral sleeve fins & petite pelvic fins (mirrored symmetrically)
        for side, tag, leg_tag in ((1, "arm_l", "leg_l"), (-1, "arm_r", "leg_r")):
            body.tag = tag
            p_root = [
                (0.185, -0.09, 0.43 + z_lift),
                (0.202, -0.01, 0.40 + z_lift),
                (0.188, 0.06, 0.37 + z_lift),
                (0.148, 0.13, 0.34 + z_lift),
            ]
            p_mid = [
                (0.37, -0.04, 0.42 + z_lift),
                (0.43, 0.09, 0.38 + z_lift),
                (0.39, 0.21, 0.32 + z_lift),
                (0.28, 0.27, 0.27 + z_lift),
            ]
            p_tip = [
                (0.51, 0.05, 0.38 + z_lift),
                (0.58, 0.22, 0.31 + z_lift),
                (0.51, 0.36, 0.24 + z_lift),
                (0.35, 0.42, 0.20 + z_lift),
            ]
            _sculpt_koi_veil_fin(
                body,
                p_root,
                p_mid,
                p_tip,
                Vector((0.0, 0.0, 1.0)),
                0.022,
                0.006,
                _pectoral_pal,
                "pearl_white",
                side=side,
                rows=8,
                sub=4,
                wave_amp=0.036,
                wave_cycles=2.8,
                lobes=3,
                lobe_amp=0.08,
                ray_pleat=0.004,
                ray_count=5,
            )

            body.tag = leg_tag
            v_root = [
                (0.08, -0.01, 0.26 + z_lift),
                (0.09, 0.07, 0.25 + z_lift),
                (0.07, 0.14, 0.25 + z_lift),
            ]
            v_mid = [
                (0.14, 0.06, 0.17 + z_lift),
                (0.16, 0.14, 0.15 + z_lift),
                (0.13, 0.21, 0.16 + z_lift),
            ]
            v_tip = [
                (0.18, 0.14, 0.08 + z_lift),
                (0.20, 0.23, 0.06 + z_lift),
                (0.15, 0.29, 0.09 + z_lift),
            ]
            _sculpt_koi_veil_fin(
                body,
                v_root,
                v_mid,
                v_tip,
                Vector((0.0, 0.0, 1.0)),
                0.016,
                0.005,
                _tail_pal,
                "pearl_white",
                side=side,
                rows=5,
                sub=3,
                wave_amp=0.016,
                wave_cycles=2.2,
                lobes=2,
                lobe_amp=0.06,
                ray_pleat=0.002,
                ray_count=3,
            )

        # Long double-lobed flowing bridal-veil tail fin sweeping dramatically behind (mirrored L/R)
        body.tag = "tail"
        t_root = [
            (0.008, 0.39, 0.48 + z_lift),
            (0.013, 0.38, 0.46 + z_lift),
            (0.014, 0.37, 0.44 + z_lift),
            (0.013, 0.37, 0.42 + z_lift),
            (0.014, 0.37, 0.40 + z_lift),
            (0.013, 0.38, 0.38 + z_lift),
            (0.008, 0.39, 0.36 + z_lift),
        ]
        t_mid = [
            (0.09, 0.62, 0.63 + z_lift),
            (0.15, 0.69, 0.58 + z_lift),
            (0.17, 0.71, 0.50 + z_lift),
            (0.10, 0.61, 0.42 + z_lift),
            (0.17, 0.71, 0.34 + z_lift),
            (0.15, 0.69, 0.26 + z_lift),
            (0.09, 0.62, 0.21 + z_lift),
        ]
        t_tip = [
            (0.12, 0.90, 0.72 + z_lift),
            (0.22, 1.05, 0.66 + z_lift),
            (0.25, 1.04, 0.53 + z_lift),
            (0.12, 0.76, 0.42 + z_lift),
            (0.25, 1.04, 0.30 + z_lift),
            (0.22, 1.05, 0.17 + z_lift),
            (0.12, 0.90, 0.10 + z_lift),
        ]
        for side in (1, -1):
            _sculpt_koi_veil_fin(
                body,
                t_root,
                t_mid,
                t_tip,
                Vector((1.0, 0.0, 0.0)),
                0.024,
                0.006,
                _tail_pal,
                "pearl_white",
                side=side,
                rows=10,
                sub=4,
                wave_amp=0.046,
                wave_cycles=3.4,
                lobes=3,
                lobe_amp=0.08,
                ray_pleat=0.004,
                ray_count=6,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14 + z_lift), (0.0, 0.02, 0.44 + z_lift)),
        ("Body", "Root", (0.0, 0.02, 0.44 + z_lift), (0.0, -0.17, 0.47 + z_lift)),
        ("Head", "Body", (0.0, -0.17, 0.47 + z_lift), (0.0, flush_c[1], flush_c[2] + flush_r[2])),
        ("Tail", "Body", (0.0, 0.35, 0.425 + z_lift), (0.0, 0.86, 0.44 + z_lift)),
        ("Arm.L", "Body", (r_b * 0.78, -0.04, 0.42 + z_lift), (r_b + 0.27, 0.16, 0.28 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.04, 0.42 + z_lift), (-r_b - 0.27, 0.16, 0.28 + z_lift)),
        ("Leg.L", "Root", (0.10, 0.04, 0.25 + z_lift), (0.15, 0.15, 0.08 + z_lift)),
        ("Leg.R", "Root", (-0.10, 0.04, 0.25 + z_lift), (-0.15, 0.15, 0.08 + z_lift)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=flush_c)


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
    "seakingjoe": build_seaking_overhaul,
    "goldeenjoe": build_goldeen_overhaul,
    "staryujoe": build_starfish_overhaul,
    "starmiejoe": build_starfish_overhaul,
    "mrmimejoe": build_mrmime_overhaul,
}
