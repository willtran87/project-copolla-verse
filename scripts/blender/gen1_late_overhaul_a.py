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
    head_r = (0.162, 0.162, 0.156) if is_maro else (0.186, 0.178, 0.164)
    # Note: spec["palette"] overrides pal_extra keys of the same name ("main", "dark", "hi", "horn", "skull"),
    # so all extra accents use distinct key names here.
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f2e2b8",
            "skull_mid": "#e8dfd0",
            "skull_sh": "#cfc3ac",
            "claw": "#fbf8ef",
            "crack": "#54493c",
            "club_grip": "#e2d8c5",
            "brown_dk": "#7b4e26" if is_maro else "#8d5d31",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="skull",
        sculpt_rim="skull",
        sculpt_scale=(0.76, 0.74) if is_maro else (0.76, 0.74),
        sculpt_segs=18,
        sculpt_rings=10,
        sculpt_rim_width=0.012,
        sculpt_protrude=0.010,
    )

    def _sculpt_bone_club(grip: Vector, club_dir: Vector, club_len: float, r_shaft: float, r_knob: float):
        """Sculpt a chunky double-knobbled Gen-1 ivory bone club centered at `grip`."""
        axis = club_dir.normalized()
        u_ax, v_ax = core.ortho_frame(axis, Vector((0.0, 1.0, 0.0)))
        stations = [
            (-0.28 * club_len, r_shaft * 1.40, "skull_mid"),
            (-0.18 * club_len, r_shaft * 1.06, "skull"),
            (-0.04 * club_len, r_shaft * 0.90, "club_grip"),
            (0.06 * club_len, r_shaft * 0.90, "club_grip"),
            (0.28 * club_len, r_shaft * 1.04, "skull"),
            (0.54 * club_len, r_shaft * 1.28, "skull"),
            (0.72 * club_len, r_shaft * 1.60, "skull"),
        ]
        rings = [core.axis_ring(grip + axis * d, u_ax, v_ax, rad, rad * 0.94, 10) for d, rad, _ in stations]
        body.loft(
            rings,
            lambda k, _i: stations[min(k + 1, len(stations) - 1)][2],
            cap_start="skull_sh",
            cap_end="skull",
        )
        for d_end, rad, sep_f, p_col in (
            (-0.30 * club_len, r_knob * 0.78, 0.56, "skull_mid"),
            (0.75 * club_len, r_knob, 0.62, "skull"),
        ):
            c_end = grip + axis * d_end
            for sgn_k in (-1.0, 1.0):
                k_pos = c_end + u_ax * (sgn_k * rad * sep_f)
                body.sphere(k_pos, rad, rad * 0.94, rad, p_col, segs=10, rings=6)
            body.sphere(c_end - axis * (rad * 0.18), rad * 0.74, rad * 0.74, rad * 0.74, "skull_mid", segs=8, rings=5)

    # ------------------------------------------------------------------
    # 1. Unified Sculpted Dinosaur Skull Head (snug brow visor, sleek cheeks, snout & swept horns)
    # ------------------------------------------------------------------
    body.tag = "head"
    hx, hy, hz = head_c
    rx, ry, rz = head_r
    with L.mat_slot(body, "matte"):
        # Smooth occipital & parietal rear skull extension blended tightly into the sculpted skull sphere
        # (NO detached helmet rim gap and NO chinstrap collar!)
        skull_back = core.Sec(
            [
                (hz - rz * 0.52, hy + 0.055, rx * 0.86, ry * 0.42, ry * 0.96),
                (hz + rz * 0.08, hy + 0.048, rx * 0.98, ry * 0.58, ry * 1.12),
                (hz + rz * 0.62, hy + 0.032, rx * 0.98, ry * 0.74, ry * 1.14),
                (hz + rz * 0.92, hy + 0.025, rx * 0.82, ry * 0.74, ry * 0.96),
                (hz + rz * 1.12, hy + 0.035, rx * 0.48, ry * 0.48, ry * 0.62),
                (hz + rz * 1.21, hy + 0.042, rx * 0.20, ry * 0.22, ry * 0.26),
            ],
            pf=0.90,
            pb=1.0,
        )
        body.loft(
            [skull_back.ring(z, 18) for z in skull_back.z],
            lambda k, _i: "skull_sh" if k == 0 else ("skull_mid" if k == 1 else "skull"),
            cap_start="skull_sh",
            cap_end="skull",
        )

        # Snug angled dinosaur brow visor & sleek temple cheekbones tapering directly into snout
        for side in (1, -1):
            # Fierce angled brow crest hugging forehead cleanly above Joe's eyes
            brow_pts = [
                (0.003 * side, hy - ry * 0.84, hz + rz * (0.64 if is_maro else 0.68)),
                (0.062 * side, hy - ry * 0.88, hz + rz * (0.76 if is_maro else 0.78)),
                (0.124 * side, hy - ry * 0.56, hz + rz * (0.76 if is_maro else 0.74)),
                (rx * 0.88 * side, hy + 0.01, hz + rz * 0.42),
            ]
            L.catmull_tube(
                body,
                brow_pts,
                [(0.024, 0.020), (0.028, 0.024), (0.028, 0.024), (0.022, 0.018)],
                segs=8,
                samples=2,
                pal_fn="skull",
                cap_start="skull",
                cap_end="skull_mid",
            )
            # Sleek temple-to-jaw bone cheek ridge (tucked along sides, NO chinstrap collar!)
            body.cone(
                (rx * 0.86 * side, hy + 0.02, hz - rz * 0.06),
                (rx * 0.62 * side, hy - ry * 0.48, hz - rz * 0.70),
                (0.036, 0.028),
                "skull_mid",
                segs=7,
                r_tip=0.022,
            )

            # Bold swept rear skull horns — deeply rooted inside upper-rear cranium (base_out = 0.000m!)
            if is_maro:
                horn_pts = [
                    (0.056 * side, hy + 0.02, hz + rz * 0.58),
                    (0.122 * side, hy + 0.14, hz + rz * 0.96),
                    (0.205 * side, hy + 0.29, hz + rz * 1.32),
                    (0.275 * side, hy + 0.44, hz + rz * 1.62),
                ]
                horn_rads = [(0.080, 0.070), (0.054, 0.048), (0.028, 0.026), (0.006, 0.006)]
                L.catmull_tube(
                    body,
                    horn_pts,
                    horn_rads,
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, _i: "skull" if k <= 3 else "skull_mid",
                    cap_start="skull",
                    cap_end="skull_mid",
                )
                # Sleek swept rear-cheek bone fin along lower jawline
                body.cone(
                    (rx * 0.64 * side, hy + 0.03, hz - rz * 0.22),
                    (rx * 1.22 * side, hy + 0.20, hz - rz * 0.06),
                    (0.040, 0.030),
                    "skull_mid",
                    segs=6,
                    r_tip=0.006,
                )
            else:
                # Iconic chunky, sturdy triangular Gen-1 Cubone skull horns
                horn_pts = [
                    (0.064 * side, hy + 0.02, hz + rz * 0.56),
                    (0.132 * side, hy + 0.12, hz + rz * 0.98),
                    (0.198 * side, hy + 0.22, hz + rz * 1.38),
                ]
                horn_rads = [(0.088, 0.078), (0.050, 0.046), (0.008, 0.008)]
                L.catmull_tube(
                    body,
                    horn_pts,
                    horn_rads,
                    segs=7,
                    samples=2,
                    pal_fn="skull",
                    cap_start="skull",
                    cap_end="skull_mid",
                )

        # Integrated sculpted dinosaur muzzle/snout cleanly below Joe's chin (zero gap, zero face clip!)
        snout_ext = 1.44 if is_maro else 1.26
        snout_z = hz - rz * 0.80
        snout_y_vals = [hy + 0.01, hy - ry * 0.56, hy - ry * (snout_ext * 0.76), hy - ry * snout_ext]
        snout_w_vals = [rx * 0.76, rx * 0.72, rx * 0.62, rx * 0.42]
        snout_h_vals = [0.044, 0.042, 0.036, 0.025]
        snout_rings = []
        for sy, sw, sh in zip(snout_y_vals, snout_w_vals, snout_h_vals):
            ring = []
            for i in range(12):
                th = 2.0 * math.pi * i / 12.0
                dz_r = math.sin(th) * sh * (0.76 if math.sin(th) < 0 else 1.0)
                ring.append(Vector((math.cos(th) * sw, sy, snout_z + dz_r)))
            snout_rings.append(ring)
        body.loft(
            snout_rings,
            lambda k, _i: "skull_mid" if k == 0 else "skull",
            cap_start="skull_sh",
            cap_end="skull",
        )
        for side in (1, -1):
            ny = hy - ry * (snout_ext * 0.84)
            body.sphere((0.042 * side, ny + 0.012, snout_z + 0.022), 0.022, 0.024, 0.016, "skull", segs=8, rings=4)
            body.sphere((0.040 * side, ny - 0.004, snout_z + 0.020), 0.013, 0.011, 0.010, "crack", segs=6, rings=4)

        if is_maro:
            # Sleek flush parietal brow ridge along Marowak's skull crown
            L.catmull_tube(
                body,
                [
                    (0.0, hy - ry * 0.68, hz + rz * 0.80),
                    (0.0, hy - ry * 0.22, hz + rz * 1.08),
                    (0.0, hy + 0.10, hz + rz * 1.24),
                ],
                [(0.026, 0.022), (0.028, 0.026), (0.014, 0.014)],
                segs=6,
                samples=2,
                pal_fn="skull",
                cap_start="skull",
                cap_end="skull_mid",
            )
        else:
            # Crisp signature Gen-1 Cubone zig-zag forehead skull crack inlaid clearly on front-right brow
            crack_pts = [
                (0.036, hy - ry * 0.72, hz + rz * 0.78),
                (0.014, hy - ry * 0.60, hz + rz * 0.92),
                (0.044, hy - ry * 0.42, hz + rz * 1.02),
                (0.022, hy - ry * 0.14, hz + rz * 1.12),
            ]
            L.catmull_tube(
                body,
                crack_pts,
                [(0.012, 0.009), (0.013, 0.010), (0.012, 0.009), (0.009, 0.007)],
                segs=5,
                samples=1,
                pal_fn="crack",
                cap_start="crack",
                cap_end="crack",
            )

    # ------------------------------------------------------------------
    # 2. Contoured Dinosaur Body, Symmetric Oval Cream Belly & Dorsal Spikes
    # ------------------------------------------------------------------
    body.tag = "body"
    hip_z = 0.26 if is_maro else 0.18
    top_z = 0.73 if is_maro else 0.51
    r_b = 0.232 if is_maro else 0.246
    if is_maro:
        b_sec = core.Sec(
            [
                (hip_z - 0.05, 0.03, r_b * 0.84, r_b * 0.76, r_b * 0.86),
                (hip_z + 0.06, 0.01, r_b * 1.08, r_b * 1.00, r_b * 1.06),
                (hip_z + 0.18, -0.01, r_b * 1.00, r_b * 0.92, r_b * 0.96),
                (hip_z + 0.30, -0.02, r_b * 0.98, r_b * 0.90, r_b * 0.94),
                (top_z - 0.09, -0.03, r_b * 0.94, r_b * 0.84, r_b * 0.88),
                (top_z - 0.03, -0.045, r_b * 0.74, r_b * 0.66, r_b * 0.72),
                (top_z + 0.01, -0.055, r_b * 0.50, r_b * 0.48, r_b * 0.52),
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
                (top_z - 0.07, -0.03, r_b * 0.86, r_b * 0.80, r_b * 0.84),
                (top_z - 0.02, -0.045, r_b * 0.70, r_b * 0.66, r_b * 0.70),
                (top_z + 0.01, -0.055, r_b * 0.52, r_b * 0.48, r_b * 0.52),
            ],
            pf=0.90,
            pb=1.0,
        )
        belly_hw = (2, 4, 4, 3, 2, 1)

    segs = 24
    belly_sets = [core.ring_front_set(segs, hw) for hw in belly_hw]

    def cub_pal(k: int, i: int) -> str:
        if 0 <= k < len(belly_sets) and i in belly_sets[k]:
            return "belly"
        return "main"

    body.loft([b_sec.ring(z, segs) for z in b_sec.z], cub_pal, cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.01), 0.112, 0.106, head_c, (1, 1, 1), "main", pal_front="main", head_r=head_r)

    spike_zs = (0.31, 0.42, 0.53, 0.63) if is_maro else (0.28, 0.38)
    for idx_s, dz_b in enumerate(spike_zs):
        y_base = b_sec.col(dz_b, 0) + b_sec.col(dz_b, 3) * 0.72
        sp_len = (0.145 if idx_s in (1, 2) else 0.115) if is_maro else 0.110
        body.cone(
            (0.0, y_base, dz_b),
            (0.0, y_base + sp_len, dz_b + 0.036),
            (0.042, 0.036),
            "brown_dk",
            segs=6,
            r_tip=0.006,
        )

    # ------------------------------------------------------------------
    # 3. Muscular Swept Dinosaur Tail (parented to Body via Tail bone)
    # ------------------------------------------------------------------
    body.tag = "tail"
    tail_len = 0.76 if is_maro else 0.58
    L.catmull_tube(
        body,
        [
            (0.0, 0.10, hip_z + 0.04),
            (0.0, 0.32, hip_z - 0.01),
            (0.0, 0.52, hip_z + 0.06),
            (0.0, tail_len, hip_z + 0.22),
        ],
        [(0.132, 0.124), (0.092, 0.088), (0.054, 0.052), (0.014, 0.014)],
        segs=12,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    # ------------------------------------------------------------------
    # 4. Warrior Arms, Gripping Fingers & Sculptural Double-Knobbled Bone Club
    # ------------------------------------------------------------------
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.78 * side, -0.02, top_z - 0.09))
        if side == -1:
            el = Vector(((r_b + 0.10) * side, -0.09, top_z - 0.12))
            hd = Vector(((r_b + 0.15) * side, -0.24, top_z - (0.02 if is_maro else 0.08)))
        else:
            el = Vector(((r_b + 0.09) * side, -0.08, top_z - 0.15))
            hd = Vector(((r_b + 0.12) * side, -0.22, top_z - 0.16))
        body.sphere(sh, 0.084, 0.080, 0.078, "main", segs=10, rings=6)
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.076, 0.072), (0.062, 0.060), (0.056, 0.054)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        if side == 1:
            body.sphere(hd, 0.058, 0.060, 0.054, "main", segs=8, rings=5)
            for c_off in (-0.024, 0.0, 0.024):
                cb = hd + Vector((c_off, -0.026, -0.008))
                ct = cb + Vector((0.014 * side, -0.056, -0.014))
                body.cone(cb, ct, (0.017, 0.005), "claw", segs=5)
        else:
            grip_pt = hd + Vector((-0.028, -0.015, 0.012))
            club_dir = Vector((-0.24, -0.28, 1.0)) if is_maro else Vector((-0.22, -0.24, 1.0))
            club_len = 0.56 if is_maro else 0.42
            _sculpt_bone_club(
                grip_pt,
                club_dir,
                club_len,
                r_shaft=0.038 if is_maro else 0.034,
                r_knob=0.064 if is_maro else 0.054,
            )
            body.sphere(hd + Vector((-0.006, 0.006, 0.0)), 0.060, 0.058, 0.054, "main", segs=10, rings=6)
            for c_dz in (-0.022, 0.0, 0.022):
                cb = hd + Vector((-0.016, -0.038, c_dz))
                ct = grip_pt + Vector((-0.034, -0.024, c_dz * 0.9))
                body.cone(cb, ct, (0.016, 0.006), "claw", segs=5)

    # ------------------------------------------------------------------
    # 5. Sturdy Crouched Dinosaur Thighs & Clawed Feet
    # ------------------------------------------------------------------
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip_x = 0.168 if is_maro else 0.158
        body.sphere((hip_x * 0.86 * side, 0.01, hip_z + 0.04), 0.108, 0.114, 0.098, "main", segs=10, rings=6)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z + 0.04,
            0.108 if is_maro else 0.100,
            0.074,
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
        ("Tail", "Body", (0.0, 0.10, hip_z + 0.04), (0.0, tail_len * 0.9, hip_z + 0.22)),
        ("Arm.L", "Body", (r_b * 0.78, -0.02, top_z - 0.09), (r_b + 0.12, -0.22, top_z - 0.16)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.02, top_z - 0.09), (-r_b - 0.15, -0.24, top_z - (0.02 if is_maro else 0.08))),
        ("Leg.L", "Root", (0.16, 0.0, hip_z + 0.02), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, hip_z + 0.02), (-0.16, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 10. #106 Hitmonlee (coiled spring-segment limbs + kick stance) & #107 Hitmonchan (pleated tunic + gloves)
# --------------------------------------------------------------------------------------
def build_hitmonlee_overhaul(spec: dict):
    head_c = (0.0, -0.05, 0.79)
    head_r = (0.178, 0.166, 0.194)
    # Note: spec["palette"] overrides pal_extra keys of the same name ("main", "dark", "hi", "horn"),
    # so distinct palette keys are used here for warm tan shading, furrowed brow, and bandage coils.
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tan_sh": "#ac7d59",
            "brow": "#7a5134",
            "coil_band": "#e6d8b8",
            "coil_groove": "#b3997b",
            "claw": "#f5ede0",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=head_r,
        flush_scale=(0.78, 0.76),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.022,
    )

    def _bandage_spring_limb(
        ctrl: list[Vector],
        r_core0: float,
        r_core1: float,
        r_rib0: float,
        r_rib1: float,
        n_ribs: int,
        segs: int = 12,
        start_u: float = 0.05,
    ):
        """Build thick, cushioned, beveled horizontal bandage-spring rings along a curved martial-arts limb."""
        pts = core.catmull([Vector(p) for p in ctrl], samples=max(4, n_ribs))
        n_ctrl = len(ctrl)
        c_rads = [(r_core0 + (r_core1 - r_core0) * (k / max(1, n_ctrl - 1)),) * 2 for k in range(n_ctrl)]
        L.catmull_tube(
            body,
            ctrl,
            c_rads,
            segs=segs,
            samples=3,
            pal_fn="coil_groove",
            cap_start="coil_groove",
            cap_end="coil_groove",
        )
        if len(pts) < 2:
            return
        prev_u = None
        for i in range(n_ribs):
            u = start_u + (0.95 - start_u) * (i / max(1, n_ribs - 1))
            fidx = u * (len(pts) - 1)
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
            r_in = (r_core0 + (r_core1 - r_core0) * u) * 0.96
            r_out = r_rib0 + (r_rib1 - r_rib0) * u
            r_bev = r_out * 0.92
            hw = 0.017
            hb = 0.009
            rings = [
                core.axis_ring(p - tan * hw, u_v, v_v, r_in, r_in, segs),
                core.axis_ring(p - tan * hb, u_v, v_v, r_bev, r_bev, segs),
                core.axis_ring(p, u_v, v_v, r_out, r_out, segs),
                core.axis_ring(p + tan * hb, u_v, v_v, r_bev, r_bev, segs),
                core.axis_ring(p + tan * hw, u_v, v_v, r_in, r_in, segs),
            ]
            body.loft(
                rings,
                lambda k, _i: "coil_band" if k in (1, 2) else "coil_groove",
                closed=True,
            )

    def _clenched_fist(wrist: Vector, forward_dir: Vector, side: int):
        """Sculpt a clenched warm-tan martial-arts fist with 4 curled knuckles and tucked thumb."""
        f_dir = forward_dir.normalized()
        up_dir = Vector((0.0, 0.0, 1.0))
        out_dir = f_dir.cross(up_dir).normalized() * side
        up_dir = out_dir.cross(f_dir).normalized() * side
        palm_c = wrist + f_dir * 0.044
        body.sphere(wrist, 0.062, 0.060, 0.058, "tan_sh", segs=10, rings=5)
        body.sphere(palm_c, 0.072, 0.076, 0.068, "main", segs=12, rings=7)
        for idx_f, off in enumerate((-0.036, -0.012, 0.012, 0.036)):
            k_pos = palm_c + f_dir * 0.046 + out_dir * off + up_dir * (0.012 - abs(off) * 0.15)
            body.sphere(k_pos, 0.025, 0.024, 0.024, "main" if idx_f % 2 == 0 else "tan_sh", segs=8, rings=4)
            curl_pos = k_pos + f_dir * 0.010 - up_dir * 0.026
            body.sphere(curl_pos, 0.022, 0.022, 0.020, "tan_sh", segs=6, rings=4)
        th_base = palm_c - out_dir * 0.048 + up_dir * 0.032 + f_dir * 0.018
        th_tip = palm_c - out_dir * 0.012 + up_dir * 0.042 + f_dir * 0.042
        L.catmull_tube(
            body,
            [th_base, (th_base + th_tip) * 0.5 + up_dir * 0.012, th_tip],
            [(0.026, 0.024), (0.024, 0.022), (0.020, 0.018)],
            segs=7,
            samples=1,
            pal_fn="main",
            cap_start="main",
            cap_end="tan_sh",
        )

    def _martial_foot(ankle: Vector, fwd_dir: Vector, is_kick: bool = False):
        """Sculpt a sturdy warm-tan 3-clawed martial-arts foot with crisp ivory claws."""
        f_dir = fwd_dir.normalized()
        lat_dir = f_dir.cross(Vector((0.0, 0.0, 1.0)))
        if lat_dir.length < 1e-4:
            lat_dir = Vector((1.0, 0.0, 0.0))
        else:
            lat_dir.normalize()
        up_dir = lat_dir.cross(f_dir).normalized()

        body.sphere(ankle, 0.068, 0.068, 0.056, "tan_sh", segs=10, rings=5)
        foot_c = ankle + f_dir * 0.052 - up_dir * (0.012 if not is_kick else 0.004)
        body.sphere(foot_c, 0.088, 0.112, 0.046, "main", segs=12, rings=6)
        for t_off in (-0.046, 0.0, 0.046):
            toe_root = foot_c + f_dir * 0.065 + lat_dir * t_off
            toe_tip = toe_root + f_dir * 0.058 + lat_dir * (t_off * 0.22) - up_dir * (0.010 if not is_kick else 0.0)
            L.catmull_tube(
                body,
                [toe_root, toe_tip],
                [(0.026, 0.022), (0.020, 0.018)],
                segs=7,
                samples=1,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            claw_tip = toe_tip + f_dir * 0.056 + lat_dir * (t_off * 0.10) + up_dir * (0.014 if is_kick else -0.006)
            body.cone(toe_tip - f_dir * 0.008, claw_tip, (0.020, 0.016), "claw", segs=6, r_tip=0.004)

    # ------------------------------------------------------------------
    # 1. Almond-Shaped Martial-Arts Torso with Rounded Crown & Muscular Shoulders
    # ------------------------------------------------------------------
    body.tag = "body"
    lee_sec = core.Sec(
        [
            (0.35, 0.030, 0.130, 0.124, 0.134),
            (0.44, 0.015, 0.195, 0.178, 0.188),
            (0.55, 0.000, 0.232, 0.202, 0.214),
            (0.67, -0.015, 0.244, 0.206, 0.218),
            (0.79, -0.026, 0.210, 0.174, 0.198),
            (0.89, -0.028, 0.172, 0.140, 0.172),
            (0.96, -0.028, 0.136, 0.114, 0.142),
            (1.015, -0.028, 0.088, 0.076, 0.092),
            (1.055, -0.028, 0.036, 0.034, 0.038),
            (1.070, -0.028, 0.014, 0.014, 0.016),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs = 24
    body.loft(
        [lee_sec.ring(z, segs) for z in lee_sec.z],
        lambda k, i: "tan_sh" if (k == 0 or (k in (2, 3) and i in (6, 7, 16, 17))) else "main",
        cap_start="tan_sh",
        cap_end="main",
    )

    # Sculpted contoured athletic shoulder deltoids, subtle chest bevels & symmetric hip sockets
    for side in (1, -1):
        body.sphere((0.200 * side, -0.010, 0.69), 0.092, 0.086, 0.076, "main", segs=10, rings=6)
        body.sphere((0.228 * side, -0.015, 0.66), 0.076, 0.072, 0.058, "tan_sh", segs=10, rings=5)
        body.sphere((0.128 * side, 0.015, 0.42), 0.090, 0.086, 0.082, "tan_sh", segs=10, rings=6)
        body.sphere((0.088 * side, -0.145, 0.60), 0.078, 0.048, 0.046, "main", segs=8, rings=5)

    # Bold furrowed V-brow ridge cleanly above Joe's forehead (zero face clip & tucked inside temples!)
    for side in (1, -1):
        L.catmull_tube(
            body,
            [
                (0.006 * side, -0.172, 0.922),
                (0.072 * side, -0.168, 0.950),
                (0.122 * side, -0.128, 0.928),
                (0.144 * side, -0.086, 0.868),
            ],
            [(0.022, 0.018), (0.028, 0.022), (0.024, 0.020), (0.018, 0.016)],
            segs=7,
            samples=2,
            pal_fn=lambda k, _i: "brow" if k < 4 else "tan_sh",
            cap_start="brow",
            cap_end="main",
        )
    body.sphere((0.0, -0.176, 0.926), 0.022, 0.016, 0.024, "brow", segs=6, rings=4)

    # ------------------------------------------------------------------
    # 2. Symmetric Thick Bandage-Spring Guard Arms + Clenched Warm-Tan Fists
    # ------------------------------------------------------------------
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        arm_pts = [
            Vector((0.200 * side, -0.010, 0.68)),
            Vector((0.360 * side, -0.110, 0.635)),
            Vector((0.415 * side, -0.268, 0.755)),
        ]
        _bandage_spring_limb(arm_pts, 0.052, 0.046, 0.076, 0.068, n_ribs=10, segs=12, start_u=0.06)
        _clenched_fist(arm_pts[-1], Vector((-0.18 * side, -1.0, 0.30)), side=side)

    # ------------------------------------------------------------------
    # 3. Muscular Bandage-Spring Kicking Legs + Sturdy 3-Clawed Fighter Feet
    # ------------------------------------------------------------------
    # Planted left support leg (symmetric hip socket down to z=0.35, coils cleanly below)
    body.tag = "leg_l"
    l_pts = [
        Vector((0.128, 0.015, 0.42)),
        Vector((0.160, 0.012, 0.23)),
        Vector((0.160, 0.006, 0.052)),
    ]
    _bandage_spring_limb(l_pts, 0.060, 0.054, 0.088, 0.078, n_ribs=10, segs=12, start_u=0.14)
    _martial_foot(l_pts[-1], Vector((0.0, -1.0, 0.0)), is_kick=False)

    # Dynamic poised high-kick right leg
    body.tag = "leg_r"
    r_pts = [
        Vector((-0.128, 0.015, 0.42)),
        Vector((-0.265, -0.155, 0.39)),
        Vector((-0.400, -0.335, 0.55)),
    ]
    _bandage_spring_limb(r_pts, 0.060, 0.054, 0.088, 0.078, n_ribs=11, segs=12, start_u=0.14)
    _martial_foot(r_pts[-1], Vector((-0.34, -1.0, 0.20)), is_kick=True)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.75)),
        ("Head", "Body", (0.0, -0.02, 0.75), (0.0, -0.04, 1.00)),
        ("Tail", "Body", (0.0, 0.18, 0.52), (0.0, 0.34, 0.52)),
        ("Arm.L", "Body", (0.200, -0.010, 0.68), (0.415, -0.268, 0.755)),
        ("Arm.R", "Body", (-0.200, -0.010, 0.68), (-0.415, -0.268, 0.755)),
        ("Leg.L", "Root", (0.128, 0.015, 0.42), (0.160, 0.006, 0.04)),
        ("Leg.R", "Root", (-0.128, 0.015, 0.42), (-0.400, -0.335, 0.55)),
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
    c_main = (-0.19, -0.04, 0.59)
    r_main = 0.292
    c_sub = (0.36, 0.04, 0.39)
    r_sub = 0.220
    extras = [("body", c_sub, (r_sub * 0.992, r_sub * 0.992, r_sub * 0.992), (0.66, 0.60), None, 0.015)]
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gas_royal": "#8b5fb4",
            "gas_shade": "#59387d",
            "gas_rim": "#a982cf",
            "gas_pit": "#251538",
            "skull_yel": "#f3edc2",
            "skull_sh": "#d6cc96",
            "smog_core": "#cbc77a",
            "smog_puff": "#eae7b6",
        },
        face_mode="flush",
        flush_c=c_main,
        flush_r=(r_main * 0.992, r_main * 0.992, r_main * 0.992),
        flush_scale=(0.64, 0.58),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
        extra_flush_heads=extras,
    )

    def _volcano_crater(ctr: tuple[float, float, float], rad: float, dir_v: tuple[float, float, float], base_r: float, lip_r: float, height: float):
        """Flared volcanic gas crater deeply rooted inside a gas-mine sphere with dark-violet pit."""
        d = Vector(dir_v).normalized()
        u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
        c_v = Vector(ctr)
        stations = (
            (rad * 0.72, base_r * 1.48, "gas_shade"),
            (rad * 0.96, base_r * 1.28, "gas_shade"),
            (rad + height * 0.46, base_r * 0.98, "gas_royal"),
            (rad + height * 0.86, lip_r * 1.08, "gas_rim"),
            (rad + height * 1.02, lip_r * 1.00, "gas_rim"),
            (rad + height * 0.96, lip_r * 0.66, "gas_pit"),
            (rad + height * 0.34, lip_r * 0.34, "gas_pit"),
        )
        rings = [core.axis_ring(c_v + d * dist, u, v, r_st, r_st, 12) for dist, r_st, _ in stations]
        pals = [p for _, _, p in stations]
        body.loft(
            rings,
            lambda k, _i: pals[min(k + 1, len(pals) - 1)],
            closed=True,
            cap_start="gas_shade",
            cap_end="gas_pit",
        )

    def _sculpt_emblem(ctr: tuple[float, float, float], rad: float, sc: float, with_skull: bool):
        """Bold symmetric cream-yellow skull-and-crossbones (or crossed-bones X-mark) cleanly seated below chin."""
        d_sk = Vector((0.0, -0.74, -0.67)).normalized()
        u_sk = Vector((1.0, 0.0, 0.0))
        v_sk = d_sk.cross(u_sk).normalized()
        p_sk = Vector(ctr) + d_sk * (rad * 0.98)

        def sk_pt(lx: float, ly: float, lz: float) -> Vector:
            return p_sk + u_sk * (lx * sc) + v_sk * (ly * sc) + d_sk * (lz * sc)

        if with_skull:
            dome_rings = []
            for lz, rx, ry in (
                (-0.020, 0.056, 0.044),
                (0.002, 0.054, 0.042),
                (0.015, 0.046, 0.036),
                (0.023, 0.028, 0.022),
            ):
                ring = [sk_pt(math.cos(2.0 * math.pi * i / 10.0) * rx, 0.018 + math.sin(2.0 * math.pi * i / 10.0) * ry, lz) for i in range(10)]
                dome_rings.append(ring)
            body.loft(dome_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

            jaw_rings = []
            for lz, rx, ry in (
                (-0.020, 0.034, 0.022),
                (0.004, 0.033, 0.021),
                (0.016, 0.028, 0.018),
                (0.021, 0.020, 0.013),
            ):
                ring = [sk_pt(math.cos(2.0 * math.pi * i / 8.0) * rx, -0.015 + math.sin(2.0 * math.pi * i / 8.0) * ry, lz) for i in range(8)]
                jaw_rings.append(ring)
            body.loft(jaw_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

            for s in (1, -1):
                eye_rings = [
                    [sk_pt(0.021 * s + math.cos(2.0 * math.pi * i / 6.0) * rad_e, 0.020 + math.sin(2.0 * math.pi * i / 6.0) * rad_e * 0.92, lz) for i in range(6)]
                    for lz, rad_e in ((0.012, 0.013), (0.025, 0.012))
                ]
                body.loft(eye_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

            nose_rings = [
                [sk_pt(0.0, 0.007, 0.014), sk_pt(-0.008, -0.004, 0.014), sk_pt(0.008, -0.004, 0.014)],
                [sk_pt(0.0, 0.006, 0.025), sk_pt(-0.007, -0.003, 0.025), sk_pt(0.007, -0.003, 0.025)],
            ]
            body.loft(nose_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

        y_off = 0.0 if with_skull else 0.030
        for s in (1, -1):
            p0 = sk_pt(-0.072 * s, -0.062 + y_off, -0.012)
            pm = sk_pt(0.0, -0.034 + y_off, 0.014)
            p1 = sk_pt(0.072 * s, -0.006 + y_off, -0.012)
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
            for end_x, end_y in ((-0.075 * s, -0.064 + y_off), (0.075 * s, -0.004 + y_off)):
                for dx_c, dy_c in ((-0.007 * s, 0.007), (0.007 * s, -0.007)):
                    body.sphere(
                        sk_pt(end_x + dx_c, end_y + dy_c, -0.007),
                        0.014 * sc,
                        0.014 * sc,
                        0.013 * sc,
                        "skull_sh",
                        segs=7,
                        rings=5,
                    )

    with L.mat_slot(body, "matte"):
        body.tag = "body"
        # Primary dominant upper-left 20x12 jewel-faceted royal-purple gas-mine sphere
        body.sphere(c_main, r_main, r_main, r_main, "gas_royal", segs=20, rings=12)
        for dx, dy, dz, br, lr, vh in (
            (0.00, 0.28, 0.96, 0.064, 0.079, 0.066),
            (-0.76, 0.10, 0.64, 0.068, 0.084, 0.072),
            (-0.94, 0.28, -0.18, 0.060, 0.074, 0.062),
            (-0.76, 0.14, -0.63, 0.058, 0.070, 0.058),
            (0.08, 0.95, 0.28, 0.062, 0.074, 0.062),
            (-0.22, 0.84, -0.49, 0.060, 0.072, 0.060),
            (-0.10, 0.36, -0.93, 0.056, 0.068, 0.056),
        ):
            _volcano_crater(c_main, r_main, (dx, dy, dz), br, lr, vh)
        _sculpt_emblem(c_main, r_main, 1.0, with_skull=True)

        # Thick beveled purple toxic-conduit bridge + flanged collars connecting main & twin spheres solidly
        bridge_dir = (Vector(c_sub) - Vector(c_main)).normalized()
        p_br_a = Vector(c_main) + bridge_dir * (r_main * 0.72)
        p_br_b = Vector(c_sub) - bridge_dir * (r_sub * 0.72)
        p_br_m = (p_br_a + p_br_b) * 0.5
        L.catmull_tube(
            body,
            [p_br_a, p_br_m, p_br_b],
            [(0.124, 0.124), (0.104, 0.104), (0.112, 0.112)],
            segs=12,
            samples=3,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        u_br, v_br = core.ortho_frame(bridge_dir, Vector((0.0, 0.0, 1.0)))
        for p_col, col_r in ((Vector(c_main) + bridge_dir * (r_main * 0.94), 0.120), (Vector(c_sub) - bridge_dir * (r_sub * 0.92), 0.110)):
            c_rings = [
                core.axis_ring(p_col - bridge_dir * 0.020, u_br, v_br, col_r * 0.96, col_r * 0.96, 12),
                core.axis_ring(p_col, u_br, v_br, col_r * 1.10, col_r * 1.10, 12),
                core.axis_ring(p_col + bridge_dir * 0.020, u_br, v_br, col_r * 0.96, col_r * 0.96, 12),
            ]
            body.loft(c_rings, "gas_royal", closed=True, cap_start="gas_royal", cap_end="gas_royal")

        # Secondary lower-right 18x10 twin gas-mine sphere + 2nd Joe face + matching X-mark + craters
        body.sphere(c_sub, r_sub, r_sub, r_sub, "gas_royal", segs=18, rings=10)
        for dx, dy, dz, br, lr, vh in (
            (0.36, 0.12, 0.92, 0.052, 0.066, 0.058),
            (0.92, 0.22, 0.32, 0.050, 0.062, 0.054),
            (0.76, 0.15, -0.63, 0.048, 0.060, 0.052),
            (0.18, 0.96, -0.22, 0.050, 0.062, 0.054),
            (0.22, -0.16, -0.96, 0.046, 0.056, 0.048),
        ):
            _volcano_crater(c_sub, r_sub, (dx, dy, dz), br, lr, vh)
        _sculpt_emblem(c_sub, r_sub, 0.78, with_skull=False)

        # Budding 3rd rear-lower toxic sphere solidly joined to both spheres via curved conduit tubes
        c_bud = (0.06, 0.22, 0.26)
        r_bud = 0.124
        d_mb = (Vector(c_bud) - Vector(c_main)).normalized()
        d_sb = (Vector(c_bud) - Vector(c_sub)).normalized()
        L.catmull_tube(
            body,
            [Vector(c_main) + d_mb * (r_main * 0.72), Vector((-0.02, 0.14, 0.36)), Vector(c_bud) - d_mb * (r_bud * 0.55)],
            [(0.086, 0.086), (0.070, 0.070), (0.076, 0.076)],
            segs=10,
            samples=2,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        L.catmull_tube(
            body,
            [Vector(c_sub) + d_sb * (r_sub * 0.72), Vector((0.20, 0.15, 0.31)), Vector(c_bud) - d_sb * (r_bud * 0.55)],
            [(0.076, 0.076), (0.062, 0.062), (0.068, 0.068)],
            segs=10,
            samples=2,
            pal_fn="gas_royal",
            cap_start="gas_royal",
            cap_end="gas_royal",
        )
        body.sphere(c_bud, r_bud, r_bud, r_bud, "gas_royal", segs=14, rings=8)
        _volcano_crater(c_bud, r_bud, (0.05, 0.72, -0.68), 0.036, 0.046, 0.038)
        _volcano_crater(c_bud, r_bud, (0.12, 0.92, 0.36), 0.034, 0.042, 0.036)

        # 2 detached billowing chartreuse/olive-cream faceted smog clouds drifting organically (matching v37 koffingjoe!)
        weez_clouds = (
            # Cloud 1 drifting off primary sphere's upper-left crater
            (
                ((-0.55, 0.05, 0.91), 0.050, "smog_core"),
                ((-0.62, 0.08, 0.97), 0.078, "smog_core"),
                ((-0.56, 0.11, 1.04), 0.058, "smog_puff"),
                ((-0.69, 0.05, 1.01), 0.066, "smog_puff"),
                ((-0.66, 0.03, 0.92), 0.046, "smog_core"),
                ((-0.74, 0.09, 1.07), 0.045, "smog_puff"),
                ((-0.62, 0.12, 1.09), 0.042, "smog_puff"),
                ((-0.78, 0.07, 1.02), 0.034, "smog_puff"),
            ),
            # Cloud 2 drifting off secondary sphere's upper-right crater
            (
                ((0.50, 0.07, 0.80), 0.048, "smog_core"),
                ((0.56, 0.10, 0.86), 0.074, "smog_core"),
                ((0.51, 0.13, 0.93), 0.056, "smog_puff"),
                ((0.63, 0.08, 0.90), 0.062, "smog_puff"),
                ((0.61, 0.06, 0.81), 0.044, "smog_core"),
                ((0.68, 0.11, 0.96), 0.042, "smog_puff"),
                ((0.57, 0.14, 0.98), 0.038, "smog_puff"),
            ),
        )
        for cloud in weez_clouds:
            for pt, rad, pcol in cloud:
                body.sphere(pt, rad, rad * 0.88, rad * 0.92, pcol, segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), c_main),
        ("Head", "Body", c_main, (c_main[0], c_main[1] - 0.04, c_main[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.46), (0.0, 0.34, 0.46)),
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
    """Iconic heavy low-slung charging armored stone rhinoceros (#111 Rhyhornjoe):
    sculpted interlocking faceted slate-grey granite carapace shields wrapping smoothly
    over shoulders, back, flanks, and tapered rump; bold armored brow visor & chiseled
    rocky jaw cleanly framing Joe's face; deeply seated conical nose drill-horn, crown
    spike, and swept-back angular rocky ears; 4 wide-set armored pillar legs with faceted
    knee guards and 2 bold sculpted white toes each.
    """
    head_c = (0.0, -0.46, 0.39)
    head_r = (0.235, 0.210, 0.190)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "granite": "#808b99",
            "plate_dk": "#4b5563",
            "plate_deep": "#37404c",
            "plate_lt": "#aebac8",
            "ivory": "#f1ebda",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="granite",
        sculpt_rim="plate_dk",
        sculpt_scale=(0.75, 0.71),
        sculpt_segs=14,
        sculpt_rings=9,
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
        for z_frac, s_frac in ((-0.78, 0.86), (-0.12, 1.05), (0.54, 0.84), (0.96, 0.46)):
            ring = []
            for i in range(n_sides):
                ang = 2.0 * math.pi * (i + 0.5) / n_sides
                ring.append(xform(math.cos(ang) * rx * s_frac, math.sin(ang) * ry * s_frac, rz * z_frac))
            rings.append(ring)
        body.loft(rings, lambda k, _i: pal_top if k >= 1 else pal_side, closed=True, cap_start=pal_side, cap_end=pal_top)

    def _carapace_arch(
        y_front: float,
        y_back: float,
        z_spine: float,
        z_tilt: float,
        rx_body: float,
        rz_body: float,
        thick: float,
        max_theta_deg: float,
        n_arc: int,
        pal_crest: str,
        pal_flank: str,
        pal_rim: str,
    ):
        """Sculpted curved polygonal carapace armor shield hugging torso back & flanks."""
        cy_mid = 0.5 * (y_front + y_back)
        half_y = 0.5 * (y_back - y_front)
        y_prof = [
            (-1.00, 0.00, -0.025, 0.78),
            (-0.78, thick * 0.88, -0.010, 0.96),
            (0.00, thick * 1.12, 0.000, 1.00),
            (0.78, thick * 0.92, 0.012, 0.96),
            (1.00, 0.00, 0.024, 0.76),
        ]

        def arch_pt(u_y: float, th: float, radial_off: float, z_drop: float) -> Vector:
            st, ct = math.sin(th), math.cos(th)
            ridge = 0.024 * max(0.0, 1.0 - abs(th) / 0.45)
            z_center = z_spine - rz_body + u_y * half_y * math.sin(math.radians(z_tilt))
            px = (rx_body + radial_off) * st
            pz = z_center + (rz_body + radial_off + ridge) * ct + z_drop
            py = cy_mid + u_y * half_y
            return Vector((px, py, pz))

        max_th = math.radians(max_theta_deg)
        outer_grid = []
        inner_grid = []
        for u_y, rad_out, z_drop, span_s in y_prof:
            row_o = []
            row_i = []
            for j in range(n_arc + 1):
                frac = -1.0 + 2.0 * (j / n_arc)
                th = frac * max_th * span_s
                edge_taper = 1.0 - 0.55 * (abs(frac) ** 3)
                row_o.append(arch_pt(u_y, th, rad_out * edge_taper, z_drop))
                row_i.append(arch_pt(u_y, th, -0.028, z_drop))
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

    # --- HEAD & ARMORED HELMET / JAW / HORN / EARS ---
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Heavy angled armored brow visor helmet framing the upper edge of Joe's face
        _bevel_slab((0.0, head_c[1] + 0.015, head_c[2] + 0.162), 0.228, 0.175, 0.078, "plate_lt", "plate_dk", tilt_x_deg=-22, n_sides=6)
        _bevel_slab((0.0, head_c[1] + 0.135, head_c[2] + 0.145), 0.248, 0.160, 0.088, "granite", "plate_dk", tilt_x_deg=-10, n_sides=6)

        # Sculpted heavy rocky jaw / chin snout framing Joe's face from below (zero clipping!)
        _bevel_slab((0.0, head_c[1] + 0.005, head_c[2] - 0.152), 0.186, 0.145, 0.062, "plate_dk", "plate_deep", tilt_x_deg=14, n_sides=6)
        _bevel_slab((0.0, head_c[1] - 0.022, head_c[2] - 0.118), 0.162, 0.105, 0.042, "plate_lt", "plate_dk", tilt_x_deg=18, n_sides=6)

        for side in (1, -1):
            # Flared angular rocky cheek-jaw shields swept back cleanly along jawline
            _bevel_slab(
                (0.200 * side, head_c[1] + 0.045, head_c[2] - 0.022),
                0.088,
                0.165,
                0.112,
                "plate_lt",
                "plate_dk",
                tilt_y_deg=22 * side,
                tilt_z_deg=-24 * side,
                n_sides=6,
            )
            # Swept-back angular cheek spike ridge tucked along jawline (no sideways handles)
            body.cone(
                (0.165 * side, head_c[1] + 0.035, head_c[2] - 0.04),
                (0.225 * side, head_c[1] + 0.155, head_c[2] - 0.045),
                0.046,
                "plate_lt",
                segs=5,
            )
            # Swept-back angular diamond rocky ears deeply rooted inside skull (base_out ~ 0)
            L.curved_blade(
                body,
                (0.135 * side, head_c[1] + 0.035, head_c[2] + 0.095),
                (0.255 * side, head_c[1] + 0.135, head_c[2] + 0.235),
                (0.345 * side, head_c[1] + 0.220, head_c[2] + 0.345),
                0.098,
                0.112,
                0.038,
                "plate_lt",
                "plate_dk",
                up_hint=Vector((0.0, -1.0, 0.28)),
            )

        # Prominent sculpted curved conical nose/forehead drill horn deeply seated in brow bridge
        horn_pts = [
            Vector((0.0, head_c[1] - 0.060, head_c[2] + 0.088)),
            Vector((0.0, head_c[1] - 0.175, head_c[2] + 0.175)),
            Vector((0.0, head_c[1] - 0.265, head_c[2] + 0.295)),
            Vector((0.0, head_c[1] - 0.305, head_c[2] + 0.435)),
        ]
        L.catmull_tube(
            body,
            horn_pts,
            [(0.086, 0.078), (0.066, 0.058), (0.042, 0.038), (0.008, 0.008)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "plate_dk" if k == 0 else ("plate_lt" if k == 1 else "ivory"),
            cap_start="plate_dk",
            cap_end="ivory",
        )
        # Rear crown dorsal horn ridge seated deeply in skull
        body.cone(
            (0.0, head_c[1] + 0.030, head_c[2] + 0.135),
            (0.0, head_c[1] + 0.015, head_c[2] + 0.340),
            0.064,
            "plate_lt",
            segs=6,
        )

    # --- MASSIVE LOW-SLUNG TORSO & INTERLOCKING CARAPACE SHIELDS ---
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        rhy_pts = [
            Vector((0.0, -0.39, 0.38)),
            Vector((0.0, -0.14, 0.44)),
            Vector((0.0, 0.14, 0.42)),
            Vector((0.0, 0.41, 0.34)),
        ]
        L.catmull_tube(
            body,
            rhy_pts,
            [(0.34, 0.26), (0.43, 0.33), (0.41, 0.31), (0.24, 0.20)],
            segs=16,
            samples=2,
            pal_fn=lambda k, _i: "plate_dk" if k % 2 == 1 else "granite",
            cap_start="granite",
            cap_end="plate_dk",
        )
        # Heavy chiseled chest / brisket armor shield between front pillar legs
        _bevel_slab((0.0, -0.36, 0.23), 0.27, 0.16, 0.11, "plate_dk", "plate_deep", tilt_x_deg=26, n_sides=6)
        _bevel_slab((0.0, -0.31, 0.17), 0.21, 0.14, 0.08, "granite", "plate_dk", tilt_x_deg=32, n_sides=6)

        # 4 sculpted overlapping contoured carapace armor shields wrapping back & flanks cleanly
        _carapace_arch(-0.33, -0.09, 0.69, -10.0, 0.41, 0.29, 0.055, 76.0, 8, "plate_lt", "granite", "plate_dk")
        _carapace_arch(-0.14, 0.10, 0.75, -2.0, 0.44, 0.31, 0.060, 80.0, 8, "plate_lt", "granite", "plate_dk")
        _carapace_arch(0.05, 0.28, 0.72, 10.0, 0.41, 0.29, 0.056, 78.0, 8, "plate_lt", "granite", "plate_dk")
        _carapace_arch(0.22, 0.43, 0.61, 20.0, 0.30, 0.23, 0.048, 74.0, 8, "granite", "plate_dk", "plate_deep")

        # Sculpted faceted dorsal spine ridge peaks along the carapace midline
        for sy, sz, sh in ((-0.21, 0.75, 0.11), (-0.03, 0.81, 0.13), (0.16, 0.77, 0.11), (0.33, 0.64, 0.09)):
            body.cone((0.0, sy, sz - 0.04), (0.0, sy + 0.05, sz + sh), 0.068, "plate_lt", segs=6)

        # Contoured shoulder & hip armor flank guards hugging upper legs cleanly
        for side in (1, -1):
            _bevel_slab((0.330 * side, -0.18, 0.42), 0.058, 0.165, 0.165, "plate_lt", "plate_dk", tilt_y_deg=82 * side, n_sides=6)
            _bevel_slab((0.320 * side, 0.22, 0.39), 0.056, 0.150, 0.150, "granite", "plate_dk", tilt_y_deg=80 * side, n_sides=6)

    # --- TAPERED PLATED RUMP TAIL ---
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            [(0.0, 0.36, 0.35), (0.0, 0.54, 0.40), (0.0, 0.68, 0.48)],
            [(0.098, 0.090), (0.066, 0.060), (0.018, 0.016)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "plate_lt" if k in (2, 3) else "plate_dk",
            cap_start="plate_dk",
            cap_end="plate_lt",
        )

    # --- 4 STURDY WIDE-SET ARMORED PILLAR LEGS WITH KNEE GUARDS & 2 BOLD WHITE TOES ---
    def _rhyhorn_pillar_leg(is_f: bool, side: int, tag: str, ly: float):
        body.tag = tag
        lx = 0.295 * side
        top_z = 0.34
        with L.mat_slot(body, "matte"):
            # Deeply seated armored hip/shoulder socket inside torso
            body.sphere((lx * 0.84, ly, top_z), 0.152, 0.156, 0.145, "granite", segs=10, rings=6)
            # Chunky wide-set faceted stone pillar leg grounded flat at z=0.015 (vertical final segment)
            leg_pts = (
                [
                    ((lx * 0.88, ly, top_z), 0.140, 0.148),
                    ((lx * 1.01, ly + 0.012, 0.18), 0.122, 0.128),
                    ((lx, ly - 0.016, 0.072), 0.118, 0.124),
                    ((lx, ly - 0.016, 0.028), 0.118, 0.124),
                ]
                if is_f
                else [
                    ((lx * 0.88, ly, top_z), 0.148, 0.156),
                    ((lx * 1.02, ly - 0.020, 0.20), 0.126, 0.132),
                    ((lx * 1.00, ly - 0.016, 0.09), 0.120, 0.126),
                    ((lx, ly - 0.016, 0.028), 0.118, 0.124),
                ]
            )
            body.limb(leg_pts, "granite", segs=8, cap_start="granite", cap_end="plate_dk")
            # Broad grounded foot sole pad cleanly above ground-clipping threshold
            body.cone((lx, ly - 0.016, 0.008), (lx, ly - 0.016, 0.062), 0.128, "plate_dk", segs=8, r_tip=0.120)
            # Faceted knee armor guard seated solidly on front of pillar leg
            _bevel_slab((lx, ly - 0.092, 0.205), 0.106, 0.068, 0.092, "plate_lt", "plate_dk", tilt_x_deg=76, n_sides=6)
            # 2 bold sculpted white/ivory wedge toes per foot!
            for tx_off in (-0.048, 0.048):
                toe_cx = lx + tx_off
                toe_cy = ly - 0.110
                toe_rings = [
                    [
                        Vector((toe_cx - 0.038, toe_cy + 0.035, 0.010)),
                        Vector((toe_cx + 0.038, toe_cy + 0.035, 0.010)),
                        Vector((toe_cx + 0.034, toe_cy + 0.035, 0.070)),
                        Vector((toe_cx - 0.034, toe_cy + 0.035, 0.070)),
                    ],
                    [
                        Vector((toe_cx - 0.034, toe_cy - 0.022, 0.008)),
                        Vector((toe_cx + 0.034, toe_cy - 0.022, 0.008)),
                        Vector((toe_cx + 0.024, toe_cy - 0.022, 0.054)),
                        Vector((toe_cx - 0.024, toe_cy - 0.022, 0.054)),
                    ],
                    [
                        Vector((toe_cx - 0.020, toe_cy - 0.065, 0.010)),
                        Vector((toe_cx + 0.020, toe_cy - 0.065, 0.010)),
                        Vector((toe_cx + 0.012, toe_cy - 0.056, 0.032)),
                        Vector((toe_cx - 0.012, toe_cy - 0.056, 0.032)),
                    ],
                ]
                body.loft(toe_rings, lambda k, _i: "ivory" if k == 0 else "horn", closed=True, cap_start="plate_dk", cap_end="ivory")

    for is_f, ly in ((True, -0.21), (False, 0.25)):
        for side, tag in ((1, "arm_l" if is_f else "leg_l"), (-1, "arm_r" if is_f else "leg_r")):
            _rhyhorn_pillar_leg(is_f, side, tag, ly)

    bones = [
        ("Root", None, (0.0, 0.04, 0.15), (0.0, 0.04, 0.40)),
        ("Body", "Root", (0.0, 0.04, 0.40), (0.0, -0.24, 0.41)),
        ("Head", "Body", (0.0, -0.28, 0.41), head_c),
        ("Tail", "Body", (0.0, 0.36, 0.35), (0.0, 0.68, 0.48)),
        ("Arm.L", "Body", (0.295, -0.21, 0.34), (0.295, -0.21, 0.02)),
        ("Arm.R", "Body", (-0.295, -0.21, 0.34), (-0.295, -0.21, 0.02)),
        ("Leg.L", "Root", (0.295, 0.25, 0.34), (0.295, 0.25, 0.02)),
        ("Leg.R", "Root", (-0.295, 0.25, 0.34), (-0.295, 0.25, 0.02)),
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
    """Lush, voluminous spherical tangle of plump intertwining cobalt-blue faceted vines
    coiling organically around a deep-shadowed interior cavity, framing Joe's face cleanly
    with expressive curled vine tendrils and 2 cute sturdy beveled crimson-red boots.
    """
    fc = (0.0, -0.02, 0.44)
    fr = (0.235, 0.242, 0.235)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "core": "#090c14",
            "vine_mid": "#3568c4",
            "vine_hi": "#5e97f0",
            "vine_dk": "#1f4288",
            "vine_deep": "#142c5c",
            "crimson": "#db2e2e",
            "crimson_lt": "#f04c42",
            "crimson_dk": "#961b1b",
            "ankle_blk": "#101420",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )
    body.tag = "body"
    # Rich dark-shadowed interior cavity sphere hugging Joe's face & anchoring all vines
    body.sphere(fc, fr[0], fr[1], fr[2], "core", segs=14, rings=9)

    def _vine_coil(pts_list, r_tube: float, v_pal: str, samples: int = 2, segs: int = 7):
        vecs = [Vector(p) for p in pts_list]
        radii = [(r_tube, r_tube)] * len(vecs)
        L.catmull_tube(body, vecs, radii, segs=segs, samples=samples, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    def _vine_tendril(pts_list, r_base: float, v_pal: str, r_tip_frac: float = 0.36):
        vecs = [Vector(p) for p in pts_list]
        n = len(vecs)
        radii = []
        for idx in range(n):
            t = idx / max(1, n - 1)
            r = r_base * (1.0 - (1.0 - r_tip_frac) * (t ** 1.25))
            radii.append((r, r))
        L.catmull_tube(body, vecs, radii, segs=7, samples=2, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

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
        n_pts: int = 9,
    ):
        """Generate an undulating spherical vine coil wrapping organically over the core.
        th=0 is FRONT (-Y), th=90 is +X, th=180 is BACK (+Y), th=270 is -X.
        """
        pts = []
        for k in range(n_pts):
            t = k / max(1, n_pts - 1)
            th = th_start + (th_end - th_start) * t
            w_s = math.sin(t * math.pi * phi_freq + phase)
            phi = phi_base + phi_amp * w_s
            rad = rad_base + rad_wave * math.cos(t * math.pi * phi_freq + phase)
            if k == 0 or k == n_pts - 1:
                rad = min(rad, 0.21)
            cp, sp = math.cos(phi), math.sin(phi)
            px = fc[0] + rad * cp * math.sin(th)
            py = fc[1] - rad * cp * math.cos(th)
            pz = fc[2] + rad * sp
            pts.append((px, py, pz))
        _vine_coil(pts, r_tube, v_pal, samples=2, segs=7)

    with L.mat_slot(body, "matte"):
        # 1) Dense inner shadow under-layer eliminating all bald gaps in 3/4, side, and rear views
        #    (strictly behind front face window: th from 52 deg around back 180 to 308 deg!)
        for lat_deg, r_lat, p_col, ph in (
            (54.0, 0.040, "vine_deep", 0.2),
            (28.0, 0.042, "vine_dk", 1.1),
            (2.0, 0.043, "vine_deep", 2.0),
            (-26.0, 0.042, "vine_dk", 0.7),
            (-52.0, 0.040, "vine_deep", 1.8),
        ):
            _braid_arc(
                math.radians(52.0),
                math.radians(308.0),
                math.radians(lat_deg),
                math.radians(14.0),
                3.0,
                0.242,
                0.018,
                ph,
                r_lat,
                p_col,
                n_pts=11,
            )

        # 2) Organic overlapping front-framing braided vine coils framing Joe's face cleanly
        #    (all points keep radial distance >= 0.175m from face center (0, 0.44) so ZERO clipping!)
        _vine_coil(
            [(-0.20, -0.09, 0.58), (-0.12, -0.19, 0.62), (0.00, -0.19, 0.64), (0.12, -0.19, 0.62), (0.20, -0.09, 0.58)],
            0.042,
            "vine_hi",
        )
        _vine_coil(
            [(-0.22, -0.02, 0.58), (-0.13, -0.15, 0.66), (0.02, -0.12, 0.70), (0.14, -0.16, 0.66), (0.23, -0.02, 0.58)],
            0.044,
            "vine_mid",
        )
        _vine_coil(
            [(-0.16, 0.04, 0.62), (-0.05, -0.07, 0.72), (0.08, -0.04, 0.71), (0.18, 0.04, 0.60)],
            0.043,
            "vine_dk",
        )

        # Lower chin / beard braided pair (strictly below z=0.28 so zero face clipping)
        _vine_coil(
            [(-0.20, -0.10, 0.30), (-0.11, -0.20, 0.25), (0.00, -0.19, 0.22), (0.11, -0.20, 0.25), (0.20, -0.10, 0.30)],
            0.042,
            "vine_mid",
        )
        _vine_coil(
            [(-0.23, -0.02, 0.27), (-0.12, -0.15, 0.19), (0.00, -0.18, 0.18), (0.13, -0.16, 0.20), (0.23, -0.02, 0.27)],
            0.044,
            "vine_hi",
        )

        # Asymmetric lush cheek & side braided coils framing Joe's face organically (|x| >= 0.19)
        _vine_coil(
            [(0.14, -0.14, 0.60), (0.21, -0.18, 0.51), (0.19, -0.18, 0.43), (0.21, -0.17, 0.34), (0.14, -0.13, 0.26)],
            0.042,
            "vine_hi",
        )
        _vine_coil(
            [(-0.14, -0.14, 0.60), (-0.21, -0.17, 0.50), (-0.19, -0.19, 0.42), (-0.21, -0.16, 0.33), (-0.13, -0.13, 0.26)],
            0.042,
            "vine_mid",
        )
        # Diagonal temple/jaw weave crossing over the outer rim (never touching face disc)
        _vine_coil([(0.05, -0.15, 0.62), (0.16, -0.20, 0.56), (0.24, -0.13, 0.46), (0.23, -0.05, 0.35)], 0.042, "vine_dk")
        _vine_coil([(-0.06, -0.15, 0.62), (-0.17, -0.19, 0.56), (-0.25, -0.12, 0.46), (-0.24, -0.04, 0.35)], 0.042, "vine_hi")
        _vine_coil([(0.24, -0.08, 0.53), (0.22, -0.17, 0.39), (0.14, -0.21, 0.27), (0.02, -0.19, 0.21)], 0.041, "vine_mid")
        _vine_coil([(-0.24, -0.08, 0.53), (-0.22, -0.17, 0.39), (-0.14, -0.21, 0.27), (-0.02, -0.19, 0.21)], 0.041, "vine_dk")

        # 3) Voluminous outer spherical braided coils wrapping shoulders, flanks, crown & back
        #    (all outer braids span flanks & back: th in [54..175] or [-54..-175] or [110..250])
        outer_braids = (
            (54.0, 165.0, 18.0, 20.0, 2.0, 0.285, 0.026, 0.3, 0.045, "vine_mid"),
            (-54.0, -165.0, 16.0, 22.0, 2.0, 0.288, 0.026, 1.4, 0.045, "vine_hi"),
            (52.0, 170.0, -12.0, 20.0, 2.2, 0.290, 0.024, 2.1, 0.045, "vine_hi"),
            (-52.0, -170.0, -14.0, 20.0, 2.2, 0.288, 0.024, 0.7, 0.045, "vine_dk"),
            (46.0, 168.0, 44.0, 18.0, 1.8, 0.282, 0.024, 1.0, 0.044, "vine_dk"),
            (-46.0, -168.0, 42.0, 18.0, 1.8, 0.284, 0.024, 2.5, 0.044, "vine_mid"),
            (48.0, 164.0, -36.0, 16.0, 1.6, 0.278, 0.022, 0.2, 0.043, "vine_mid"),
            (-48.0, -164.0, -38.0, 16.0, 1.6, 0.280, 0.022, 1.9, 0.043, "vine_hi"),
            (110.0, 250.0, 14.0, 26.0, 2.5, 0.292, 0.026, 0.5, 0.046, "vine_hi"),
            (115.0, 245.0, -18.0, 24.0, 2.5, 0.290, 0.026, 2.2, 0.046, "vine_mid"),
            (125.0, 235.0, 48.0, 18.0, 2.0, 0.282, 0.022, 1.3, 0.044, "vine_dk"),
            (130.0, 230.0, -44.0, 16.0, 2.0, 0.276, 0.022, 0.1, 0.044, "vine_dk"),
        )
        for th0, th1, pb, pa, pf, rb, rw, ph, rt, pc in outer_braids:
            _braid_arc(math.radians(th0), math.radians(th1), math.radians(pb), math.radians(pa), pf, rb, rw, ph, rt, pc, n_pts=9)

        # Vertical over-the-crown & rear-spine interlacing loops
        _vine_coil([(0.03, -0.04, 0.65), (0.08, 0.06, 0.72), (0.02, 0.22, 0.62), (-0.04, 0.28, 0.44), (0.01, 0.22, 0.25)], 0.045, "vine_hi")
        _vine_coil([(-0.07, -0.02, 0.64), (-0.12, 0.12, 0.68), (-0.06, 0.26, 0.52), (0.05, 0.26, 0.34), (-0.02, 0.16, 0.21)], 0.044, "vine_mid")

        # 4) Expressive playful curled vine tendrils around the silhouette
        tendrils = (
            ([(0.08, -0.04, 0.62), (0.17, -0.07, 0.73), (0.26, -0.09, 0.75), (0.29, -0.06, 0.68), (0.23, -0.04, 0.65)], 0.040, "vine_hi"),
            ([(-0.10, -0.05, 0.62), (-0.19, -0.09, 0.72), (-0.28, -0.07, 0.73), (-0.29, -0.03, 0.66)], 0.040, "vine_mid"),
            ([(0.20, -0.06, 0.50), (0.34, -0.09, 0.54), (0.41, -0.06, 0.47), (0.38, -0.02, 0.39), (0.32, -0.04, 0.38)], 0.040, "vine_mid"),
            ([(-0.21, -0.05, 0.48), (-0.35, -0.08, 0.51), (-0.41, -0.03, 0.44), (-0.37, 0.00, 0.36)], 0.040, "vine_hi"),
            ([(0.20, -0.08, 0.33), (0.33, -0.11, 0.29), (0.38, -0.07, 0.21), (0.32, -0.04, 0.17)], 0.038, "vine_dk"),
            ([(-0.20, -0.08, 0.34), (-0.34, -0.10, 0.31), (-0.39, -0.05, 0.24), (-0.33, -0.02, 0.19)], 0.038, "vine_hi"),
            ([(0.16, 0.12, 0.47), (0.29, 0.21, 0.51), (0.34, 0.26, 0.43), (0.28, 0.27, 0.35)], 0.038, "vine_hi"),
            ([(-0.16, 0.12, 0.45), (-0.29, 0.20, 0.48), (-0.33, 0.26, 0.40), (-0.27, 0.25, 0.33)], 0.038, "vine_dk"),
            ([(0.02, 0.14, 0.60), (0.04, 0.29, 0.64), (0.09, 0.35, 0.57), (0.05, 0.33, 0.50)], 0.038, "vine_mid"),
        )
        for tpts, rb, tp in tendrils:
            _vine_tendril(tpts, rb, tp)

    # --- 2 CUTE STURDY BEVELED CRIMSON-RED BOOTS PLANTED BENEATH THE VINE MASS ---
    def _tangela_boot(side: int, tag: str):
        body.tag = tag
        lx = 0.125 * side
        with L.mat_slot(body, "matte"):
            # Short shadowed ankle leg anchored deeply inside core sphere
            body.limb([((lx, 0.0, 0.34), 0.046, 0.046), ((lx, -0.015, 0.095), 0.042, 0.042)], "ankle_blk", segs=8)
            # Sturdy beveled crimson-red boot body (dark sole -> rich crimson upper -> beveled instep)
            boot_stations = [
                (0.000, -0.056, 0.070, 0.106, "crimson_dk"),
                (0.020, -0.058, 0.076, 0.112, "crimson"),
                (0.058, -0.056, 0.072, 0.104, "crimson"),
                (0.090, -0.044, 0.060, 0.082, "crimson_lt"),
                (0.116, -0.022, 0.048, 0.056, "crimson"),
            ]
            rings = []
            for bz, by, rx, ry, _p in boot_stations:
                ring = []
                for i in range(10):
                    ang = 2.0 * math.pi * i / 10.0
                    cy_f = math.sin(ang)
                    y_scale = ry * (1.06 if cy_f < 0 else 0.86)
                    ring.append(Vector((lx + math.cos(ang) * rx, by + cy_f * y_scale, bz)))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, _i: boot_stations[k][4],
                closed=True,
                cap_start="crimson_dk",
                cap_end="crimson_dk",
            )
            # Crisp beveled boot collar cuff hugging the ankle
            body.cone((lx, -0.018, 0.100), (lx, -0.018, 0.132), 0.056, "crimson_lt", segs=10, r_tip=0.052)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _tangela_boot(side, tag)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.02, 0.56)),
        ("Head", "Body", (0.0, -0.04, 0.44), (0.0, -0.04, 0.62)),
        ("Tail", "Body", (0.0, 0.18, 0.44), (0.0, 0.34, 0.44)),
        ("Arm.L", "Body", (0.24, 0.0, 0.44), (0.34, -0.06, 0.44)),
        ("Arm.R", "Body", (-0.24, 0.0, 0.44), (-0.34, -0.06, 0.44)),
        ("Leg.L", "Root", (0.125, 0.0, 0.28), (0.125, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.125, 0.0, 0.28), (-0.125, -0.05, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


# --------------------------------------------------------------------------------------
# 15. #115 Kangaskhan (armored kangaroo-dino + Baby Joe peeking from belly pouch x2!)
# --------------------------------------------------------------------------------------
def build_kangaskhan_overhaul(spec: dict):
    head_c = (0.0, -0.095, 1.020)
    head_r = (0.184, 0.170, 0.154)
    baby_c = (0.0, -0.338, 0.548)
    baby_r = (0.136, 0.122, 0.120)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "k_caramel": "#b67e4c",
            "k_caramel_hi": "#cf9662",
            "k_caramel_dk": "#875730",
            "k_armor": "#593923",
            "k_armor_lt": "#754d32",
            "k_cream": "#f2dfc1",
            "k_cream_dk": "#d4bc96",
            "k_claw": "#f6f0df",
            "k_baby": "#b7aad4",
            "k_baby_hi": "#cec3e8",
            "k_baby_dk": "#8475a6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="k_caramel",
        sculpt_rim="k_armor",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
        extra_sculpted_heads=[("body", baby_c, baby_r, "k_baby", None, (0.84, 0.80))],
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
        for z_frac, s_frac in ((-0.78, 0.86), (-0.12, 1.05), (0.54, 0.84), (0.96, 0.46)):
            ring = []
            for i in range(n_sides):
                ang = 2.0 * math.pi * (i + 0.5) / n_sides
                ring.append(xform(math.cos(ang) * rx * s_frac, math.sin(ang) * ry * s_frac, rz * z_frac))
            rings.append(ring)
        body.loft(rings, lambda k, _i: pal_top if k >= 1 else pal_side, closed=True, cap_start=pal_side, cap_end=pal_top)

    # Sculpted dark-brown helmeted head-crest, brow visor, jaw & compact upright kangaroo ears
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Contoured helmeted crest hugging crown & forehead naturally (zero flat beret look!)
        _bevel_slab((0.0, head_c[1] + 0.005, head_c[2] + head_r[2] * 0.78), 0.184, 0.165, 0.048, "k_armor_lt", "k_armor", tilt_x_deg=-24, n_sides=6)
        _bevel_slab((0.0, head_c[1] + 0.088, head_c[2] + head_r[2] * 0.58), 0.190, 0.155, 0.056, "k_armor", "k_armor_lt", tilt_x_deg=-6, n_sides=6)
        # Chiseled caramel jaw/muzzle cleanly below Joe's chin (zero clipping!)
        _bevel_slab((0.0, head_c[1] - 0.025, head_c[2] - 0.120), 0.150, 0.118, 0.040, "k_caramel_hi", "k_caramel_dk", tilt_x_deg=14, n_sides=6)
        for side in (1, -1):
            # Sleek swept-back temple/cheek armor plates hugging skull seamlessly
            _bevel_slab(
                (0.148 * side, head_c[1] + 0.045, head_c[2] + 0.018),
                0.042,
                0.115,
                0.082,
                "k_armor_lt",
                "k_armor",
                tilt_y_deg=10 * side,
                tilt_z_deg=-26 * side,
                n_sides=6,
            )
            # Sturdy upright-angled rounded-triangular kangaroo ears deeply seated in skull (base_out == 0)
            L.catmull_tube(
                body,
                [
                    Vector((0.095 * side, head_c[1] + 0.015, head_c[2] + 0.088)),
                    Vector((0.155 * side, head_c[1] + 0.022, head_c[2] + 0.185)),
                    Vector((0.200 * side, head_c[1] + 0.028, head_c[2] + 0.268)),
                    Vector((0.226 * side, head_c[1] + 0.034, head_c[2] + 0.330)),
                ],
                [(0.060, 0.046), (0.064, 0.042), (0.048, 0.030), (0.015, 0.011)],
                segs=8,
                samples=2,
                pal_fn=lambda k, i: "k_armor" if (k >= 5 or i in (3, 4)) else ("k_cream" if (1 <= k <= 3 and i in (0, 7)) else "k_caramel"),
                cap_start="k_caramel",
                cap_end="k_armor",
                up_hint=Vector((0.0, -1.0, 0.15)),
            )

    # Rich caramel-brown faceted marsupial titan torso with strictly symmetric smooth cream belly
    body.tag = "body"
    hip_z, top_z = 0.23, 0.87
    segs = 18
    torso = core.Sec(
        [
            (hip_z - 0.05, 0.045, 0.335, 0.288, 0.312),
            (hip_z + 0.09, 0.015, 0.415, 0.355, 0.368),
            (hip_z + 0.24, -0.010, 0.382, 0.325, 0.338),
            (hip_z + 0.39, -0.028, 0.325, 0.272, 0.288),
            (top_z - 0.11, -0.048, 0.278, 0.230, 0.246),
            (top_z - 0.02, -0.072, 0.175, 0.148, 0.162),
        ],
        pf=0.90,
        pb=1.0,
    )
    wide_i = core.ring_front_set(segs, 3)
    narrow_i = core.ring_front_set(segs, 2)

    def kang_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_i:
            return "k_cream"
        if k == 3 and i in narrow_i:
            return "k_cream"
        if i in (8, 9):
            return "k_caramel_dk"
        return "k_caramel"

    body.loft([torso.ring(z, segs) for z in torso.z], kang_pal, cap_start="k_caramel_dk", cap_end="k_caramel")
    L.neck_bridge(body, (0.0, -0.07, top_z - 0.03), 0.158, 0.140, head_c, (1, 1, 1), "k_caramel", pal_front="k_cream", head_r=head_r)

    # Layered dark-chocolate beveled dorsal armor plates down Mama's spine
    for dz_a, dy_a, rx_a, tilt_a in (
        (0.77, 0.20, 0.19, -12.0),
        (0.64, 0.24, 0.23, -4.0),
        (0.50, 0.26, 0.25, 6.0),
        (0.36, 0.24, 0.22, 14.0),
    ):
        _bevel_slab((0.0, dy_a, dz_a), rx_a, 0.088, 0.068, "k_armor_lt", "k_armor", tilt_x_deg=90.0 + tilt_a, n_sides=6)

    # Deep sculpted marsupial pouch: recessed dark interior cushion + thick sculpted 3D cream/caramel pouch bowl & rolled rim
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.275, 0.435), 0.178, 0.082, 0.118, "k_armor", segs=12, rings=6)

        # 3D sculpted marsupial pouch cup hugging lower belly & cradling Baby cleanly
        pouch_outer = []
        pouch_inner = []
        pouch_rows = [
            (0.225, 0.135, -0.320, 0.035),
            (0.285, 0.195, -0.378, 0.042),
            (0.348, 0.220, -0.410, 0.046),
            (0.402, 0.214, -0.416, 0.044),
        ]
        n_p = 10
        for row_idx, (pz, prx, py_front, thick_p) in enumerate(pouch_rows):
            ro = []
            ri = []
            for j in range(n_p + 1):
                u = -1.0 + 2.0 * (j / n_p)
                ang = math.pi * 0.48 * u
                px = prx * math.sin(ang)
                side_lift = 0.052 * (u * u) if row_idx >= 2 else 0.020 * (u * u)
                py_o = -0.245 + (py_front + 0.245) * (math.cos(ang) ** 0.85)
                py_i = py_o + thick_p * math.cos(ang * 0.7)
                ro.append(Vector((px, py_o, pz + side_lift)))
                ri.append(Vector((px * 0.92, py_i, pz + side_lift + 0.008)))
            pouch_outer.append(ro)
            pouch_inner.append(ri)

        body.shell(
            pouch_outer,
            pouch_inner,
            lambda k, _i: "k_cream_dk" if k == 0 else "k_cream",
            "k_armor",
            pal_rim="k_cream_dk",
        )
        # Plush rolled pouch rim wrapping cleanly around the front opening below Baby's chin
        L.catmull_tube(
            body,
            [
                (-0.205, -0.255, 0.458),
                (-0.125, -0.372, 0.420),
                (0.0, -0.416, 0.404),
                (0.125, -0.372, 0.420),
                (0.205, -0.255, 0.458),
            ],
            [(0.036, 0.034), (0.042, 0.036), (0.044, 0.038), (0.042, 0.036), (0.036, 0.034)],
            segs=8,
            samples=2,
            pal_fn="k_cream",
            cap_start="k_cream_dk",
            cap_end="k_cream_dk",
        )

        # Adorable pale-lavender-grey Baby Kangaskhan nestled inside pouch with clear unclipped Joe face!
        body.sphere((0.0, -0.338, 0.425), 0.132, 0.098, 0.105, "k_baby", segs=12, rings=6)
        body.sphere((baby_c[0], baby_c[1] + 0.018, baby_c[2] + baby_r[2] * 0.72), 0.114, 0.102, 0.046, "k_baby", segs=10, rings=5)
        for side in (1, -1):
            # Cute softer rounded-triangular baby kangaroo ears (clear of Mama's chin & Baby's face!)
            L.catmull_tube(
                body,
                [
                    Vector((0.072 * side, baby_c[1] + 0.015, baby_c[2] + 0.072)),
                    Vector((0.115 * side, baby_c[1] + 0.024, baby_c[2] + 0.145)),
                    Vector((0.138 * side, baby_c[1] + 0.030, baby_c[2] + 0.192)),
                ],
                [(0.044, 0.032), (0.044, 0.028), (0.018, 0.012)],
                segs=8,
                samples=2,
                pal_fn=lambda k, i: "k_baby_dk" if i in (2, 3) else "k_baby",
                cap_start="k_baby",
                cap_end="k_baby",
                up_hint=Vector((0.0, -1.0, 0.15)),
            )
            # Cute little lavender baby arms & tiny paws resting on pouch rim (strictly below Baby's chin z=0.476!)
            L.catmull_tube(
                body,
                [
                    (0.088 * side, -0.345, 0.440),
                    (0.115 * side, -0.402, 0.422),
                    (0.112 * side, -0.426, 0.406),
                ],
                [(0.034, 0.032), (0.032, 0.028), (0.034, 0.028)],
                segs=7,
                samples=1,
                pal_fn="k_baby",
                cap_start="k_baby",
                cap_end="k_baby_hi",
            )
            body.sphere((0.112 * side, -0.432, 0.404), 0.032, 0.030, 0.026, "k_baby_hi", segs=7, rings=4)

    # Massive sweeping armored kangaroo tail (Tail parented to Body!)
    body.tag = "tail"
    L.catmull_tube(
        body,
        [(0.0, 0.22, 0.28), (0.0, 0.54, 0.21), (0.0, 0.80, 0.30), (0.0, 0.96, 0.45)],
        [(0.195, 0.185), (0.142, 0.134), (0.084, 0.078), (0.026, 0.024)],
        segs=10,
        samples=2,
        pal_fn=lambda k, i: "k_caramel_dk" if i in (4, 5) else "k_caramel",
        cap_start="k_caramel_dk",
        cap_end="k_caramel",
    )
    for ty_t, tz_t, rx_t, rz_t in ((0.44, 0.30, 0.088, 0.042), (0.66, 0.31, 0.066, 0.036), (0.84, 0.38, 0.046, 0.028)):
        _bevel_slab((0.0, ty_t, tz_t), rx_t, 0.078, rz_t, "k_armor_lt", "k_armor", tilt_x_deg=-14, n_sides=6)

    # Bold sculpted beveled shoulder armor-pauldrons + powerful protective 3-clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        # Layered beveled chocolate shoulder armor-pauldrons
        _bevel_slab((0.265 * side, -0.020, 0.775), 0.128, 0.140, 0.062, "k_armor_lt", "k_armor", tilt_y_deg=26 * side, n_sides=6)
        _bevel_slab((0.338 * side, -0.028, 0.705), 0.112, 0.126, 0.054, "k_armor", "k_armor_lt", tilt_y_deg=38 * side, n_sides=6)
        sh = Vector((0.275 * side, -0.03, 0.70))
        el = Vector((0.465 * side, -0.10, 0.61))
        hd = Vector((0.435 * side, -0.28, 0.70))
        L.catmull_tube(
            body,
            [sh, el, hd],
            [(0.102, 0.096), (0.088, 0.082), (0.076, 0.072)],
            segs=9,
            samples=2,
            pal_fn="k_caramel",
            cap_start="k_caramel",
            cap_end="k_caramel_hi",
        )
        body.sculpted_claw_hand(
            hd,
            (-0.14 * side, -1.0, 0.12),
            (0.0, 0.15, 1.0),
            (side, -0.14 * side, 0.0),
            0.076,
            "k_caramel_dk",
            "k_claw",
            fingers=3,
        )

    # Thick heavy stomping kangaroo thighs & sturdy planted 3-clawed feet at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        L.biped_leg(
            body,
            side,
            tag,
            0.245,
            0.29,
            0.148,
            0.106,
            "k_caramel",
            pal_foot="k_caramel_dk",
            pal_claw="k_claw",
            claw_count=3,
            foot_size=(0.172, 0.246, 0.078),
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.04, 0.82)),
        ("Head", "Body", (0.0, -0.06, 0.82), head_c),
        ("Tail", "Body", (0.0, 0.22, 0.28), (0.0, 0.94, 0.36)),
        ("Arm.L", "Body", (0.275, -0.03, 0.70), (0.435, -0.28, 0.70)),
        ("Arm.R", "Body", (-0.275, -0.03, 0.70), (-0.435, -0.28, 0.70)),
        ("Leg.L", "Root", (0.245, 0.0, 0.29), (0.245, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.245, 0.0, 0.29), (-0.245, 0.0, 0.02)),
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


def build_seaking_overhaul(spec: dict):
    """Regal high-detail Gen-1 Seaking: plump muscular vermilion-orange goldfish torso with
    bold symmetric ink-black & pearl-white koi calico markings, sharp sculpted ivory forehead
    unicorn horn, coral lip hint, towering ruffled orange-and-black dorsal crest fin,
    lush billowing pectoral fins, and dramatic enormous double-lobed ruffled veil tail fin.
    """
    z_lift = 0.06
    head_c = (0.0, -0.22, 0.48 + z_lift)
    head_r = (0.158, 0.150, 0.138)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "seaking_lip": "#f07250",
            "seaking_orange_lt": "#f57c42",
            "seaking_fin_mid": "#e4e8f0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    def _seaking_veil_fin(
        root_pts,
        tip_pts,
        wave_hint: Vector,
        thick_root: float,
        thick_tip: float,
        pal_fn,
        pal_rim: str,
        rows: int = 7,
        sub: int = 3,
        wave_amp: float = 0.044,
        wave_cycles: float = 3.0,
    ):
        rp = core.catmull(root_pts, samples=sub)
        tp = core.catmull(tip_pts, samples=sub)
        cols = len(rp)
        grid = []
        for r in range(rows + 1):
            v = r / rows
            row = []
            for j in range(cols):
                u = j / max(1, cols - 1)
                p = rp[j].lerp(tp[j], v)
                across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
                along = tp[j] - rp[j]
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector(wave_hint)
                n.normalize()
                ripple = math.sin(u * math.pi * wave_cycles + v * 1.4) * wave_amp * (v ** 1.15)
                p = p + n * ripple
                row.append((p, n))
            grid.append(row)

        half_t = [0.5 * (thick_root + (thick_tip - thick_root) * (r / rows)) for r in range(rows + 1)]
        top = [[body.vert(p + n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        bot = [[body.vert(p - n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        for r in range(rows):
            for j in range(cols - 1):
                p_col = pal_fn(r, j, cols)
                body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), p_col)
                body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), p_col)
        for j in range(cols - 1):
            body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
            body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_fn(0, j, cols))
        for r in range(rows):
            body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_fn(r, 0, cols))
            body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_fn(r, cols - 1, cols))

    # Sharp sculpted ivory forehead unicorn horn seated deeply inside skull + coral lip hint
    body.tag = "head"
    with L.mat_slot(body, "gloss"):
        h0 = Vector((0.0, head_c[1] - 0.012, head_c[2] + head_r[2] * 0.40))
        h1 = Vector((0.0, head_c[1] - 0.058, head_c[2] + head_r[2] + 0.075))
        h2 = Vector((0.0, head_c[1] - 0.112, head_c[2] + head_r[2] + 0.182))
        h3 = Vector((0.0, head_c[1] - 0.152, head_c[2] + head_r[2] + 0.270))
        L.catmull_tube(
            body,
            [h0, h1, h2, h3],
            [(0.048, 0.050), (0.032, 0.034), (0.017, 0.018), (0.004, 0.004)],
            segs=10,
            samples=2,
            pal_fn="horn",
            cap_start="horn",
            cap_end="horn",
        )
        body.sphere((0.0, head_c[1] - 0.034, head_c[2] + head_r[2] * 0.86), 0.044, 0.044, 0.034, "horn", segs=10, rings=5)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.88), 0.026, 0.015, 0.012, "seaking_lip", segs=8, rings=4)

    # Plump muscular vermilion-orange goldfish body with bold symmetric ink-black & pearl-white koi calico markings
    body.tag = "body"
    r_b = 0.275
    ctrl_fish = [
        (0.0, -0.17, 0.48 + z_lift),
        (0.0, -0.02, 0.460 + z_lift),
        (0.0, 0.15, 0.438 + z_lift),
        (0.0, 0.33, 0.425 + z_lift),
        (0.0, 0.42, 0.425 + z_lift),
    ]
    rads_fish = [
        (0.178, 0.166),
        (r_b, r_b * 1.05),
        (r_b * 0.82, r_b * 0.88),
        (0.096, 0.114),
        (0.054, 0.068),
    ]

    def seaking_koi_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        ax = abs(nrm.x)
        # Organic curved pearl-white belly & lower mid-flank calico patch
        belly_thresh = -0.34 + 0.18 * math.exp(-((pos.y - 0.12) / 0.11) ** 2) * max(0.0, ax - 0.35)
        if nrm.z < belly_thresh:
            return "hi"
        # Bold curved symmetric ink-black koi dorsal saddle & tail peduncle collar
        saddle_y = 0.05
        saddle_z = -0.06 + 2.8 * ((pos.y - saddle_y) ** 2)
        if (-0.08 <= pos.y <= 0.19 and nrm.z > saddle_z) or (pos.y >= 0.27 and nrm.z > -0.25 + 0.20 * (0.34 - pos.y)):
            return "dark"
        return "main"

    L.catmull_tube(
        body,
        ctrl_fish,
        rads_fish,
        segs=24,
        samples=3,
        cap_start="main",
        cap_end="dark",
        pal_pos_fn=seaking_koi_pal,
        up_hint=Vector((0, 0, 1)),
    )

    def _dorsal_pal(r: int, j: int, cols: int) -> str:
        if r == 0:
            return "dark"
        if r == 1:
            return "dark" if j in (0, cols - 1) else "main"
        if r == 2:
            return "dark" if 1 <= j <= cols - 2 else "main"
        if r == 3:
            return "main" if j in (0, 1, cols - 2, cols - 1) else "seaking_orange_lt"
        if r == 4:
            return "dark" if j in (2, 5, 7) else "hi"
        return "hi"

    def _pectoral_pal(r: int, j: int, cols: int) -> str:
        if r == 0:
            return "main"
        if r == 1:
            return "dark" if j >= cols // 4 else "main"
        if r == 2:
            return "seaking_orange_lt" if j < cols // 2 else "dark"
        if r == 3:
            return "seaking_fin_mid"
        return "hi"

    def _tail_pal(r: int, j: int, cols: int) -> str:
        if r == 0:
            return "dark"
        if r == 1:
            return "main"
        if r == 2:
            return "dark" if (2 <= j <= cols - 3 and j % 3 != 0) else "seaking_orange_lt"
        if r == 3:
            return "seaking_orange_lt" if j in (0, 1, cols // 2, cols - 2, cols - 1) else "seaking_fin_mid"
        if r == 4 and j in (3, 7, 11, 15):
            return "dark"
        return "hi"

    # Towering sculpted ruffled orange-and-black dorsal crest fin (smooth rounded crest curve)
    body.tag = "body"
    d_root = [
        (0.0, -0.10, 0.63 + z_lift),
        (0.0, 0.02, 0.63 + z_lift),
        (0.0, 0.14, 0.59 + z_lift),
        (0.0, 0.26, 0.52 + z_lift),
    ]
    d_tip = [
        (0.0, 0.00, 0.94 + z_lift),
        (0.0, 0.16, 1.08 + z_lift),
        (0.0, 0.34, 0.98 + z_lift),
        (0.0, 0.44, 0.74 + z_lift),
    ]
    _seaking_veil_fin(
        d_root,
        d_tip,
        Vector((1.0, 0.0, 0.0)),
        0.030,
        0.008,
        _dorsal_pal,
        "hi",
        rows=7,
        sub=3,
        wave_amp=0.044,
        wave_cycles=3.0,
    )

    # Lush billowing ruffled pectoral fins & cute pelvic fins
    for side, tag, leg_tag in ((1, "arm_l", "leg_l"), (-1, "arm_r", "leg_r")):
        body.tag = tag
        p_root = [
            (0.200 * side, -0.10, 0.45 + z_lift),
            (0.220 * side, -0.02, 0.42 + z_lift),
            (0.205 * side, 0.06, 0.38 + z_lift),
            (0.165 * side, 0.14, 0.35 + z_lift),
        ]
        p_tip = [
            (0.57 * side, 0.01, 0.34 + z_lift),
            (0.65 * side, 0.16, 0.26 + z_lift),
            (0.59 * side, 0.30, 0.18 + z_lift),
            (0.43 * side, 0.36, 0.16 + z_lift),
        ]
        _seaking_veil_fin(
            p_root,
            p_tip,
            Vector((0.0, 0.0, 1.0)),
            0.024,
            0.007,
            _pectoral_pal,
            "hi",
            rows=7,
            sub=3,
            wave_amp=0.042,
            wave_cycles=3.0,
        )

        body.tag = leg_tag
        v_root = [
            (0.09 * side, 0.00, 0.25 + z_lift),
            (0.10 * side, 0.08, 0.24 + z_lift),
            (0.08 * side, 0.15, 0.24 + z_lift),
        ]
        v_tip = [
            (0.22 * side, 0.12, 0.06 + z_lift),
            (0.25 * side, 0.22, 0.04 + z_lift),
            (0.20 * side, 0.29, 0.07 + z_lift),
        ]
        _seaking_veil_fin(
            v_root,
            v_tip,
            Vector((0.0, 0.0, 1.0)),
            0.018,
            0.006,
            _tail_pal,
            "hi",
            rows=4,
            sub=2,
            wave_amp=0.022,
            wave_cycles=2.0,
        )

    # Dramatic enormous double-lobed ruffled veil tail fin
    body.tag = "tail"
    for side in (1, -1):
        t_root = [
            (0.012 * side, 0.39, 0.49 + z_lift),
            (0.016 * side, 0.38, 0.47 + z_lift),
            (0.017 * side, 0.37, 0.45 + z_lift),
            (0.016 * side, 0.37, 0.425 + z_lift),
            (0.017 * side, 0.37, 0.40 + z_lift),
            (0.016 * side, 0.38, 0.38 + z_lift),
            (0.012 * side, 0.39, 0.36 + z_lift),
        ]
        t_tip = [
            (0.15 * side, 0.65, 0.92 + z_lift),
            (0.29 * side, 0.82, 0.84 + z_lift),
            (0.32 * side, 0.91, 0.63 + z_lift),
            (0.20 * side, 0.80, 0.43 + z_lift),
            (0.33 * side, 0.92, 0.26 + z_lift),
            (0.30 * side, 0.86, 0.12 + z_lift),
            (0.17 * side, 0.68, 0.05 + z_lift),
        ]
        _seaking_veil_fin(
            t_root,
            t_tip,
            Vector((side, 0.0, 0.0)),
            0.026,
            0.007,
            _tail_pal,
            "hi",
            rows=8,
            sub=3,
            wave_amp=0.056,
            wave_cycles=3.4,
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14 + z_lift), (0.0, 0.02, 0.44 + z_lift)),
        ("Body", "Root", (0.0, 0.02, 0.44 + z_lift), (0.0, -0.16, 0.47 + z_lift)),
        ("Head", "Body", (0.0, -0.16, 0.47 + z_lift), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.425 + z_lift), (0.0, 0.78, 0.44 + z_lift)),
        ("Arm.L", "Body", (r_b * 0.80, -0.04, 0.42 + z_lift), (r_b + 0.30, 0.12, 0.28 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.04, 0.42 + z_lift), (-r_b - 0.30, 0.12, 0.28 + z_lift)),
        ("Leg.L", "Root", (0.10, 0.04, 0.25 + z_lift), (0.17, 0.14, 0.07 + z_lift)),
        ("Leg.R", "Root", (-0.10, 0.04, 0.25 + z_lift), (-0.17, 0.14, 0.07 + z_lift)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_starfish_overhaul(spec: dict):
    """Crisp jewel-faceted Staryujoe (#120) & dual-layered Starmiejoe (#121):
    thick sculpted beveled sea-star arms with raised central dorsal ridges & plump back
    shells grounded cleanly at z=0, gleaming faceted golden ring/sunburst bezel framing
    Joe's face, lower-left gold collar band (Staryu), and multi-faceted ruby core jewels.
    """
    is_starmie = spec["id"] == "starmiejoe"
    cz = 0.54 if is_starmie else 0.48
    flush_c = (0.0, -0.020, cz)
    flush_r = (0.156, 0.118, 0.156)
    pal_extra = (
        {
            "violet_mid": "#7547bd",
            "violet_hi": "#9b72de",
            "violet_dk": "#4d2784",
            "indigo_mid": "#46237a",
            "indigo_hi": "#633ca2",
            "indigo_dk": "#2e1456",
            "gold_hi": "#f4c84c",
            "gold_mid": "#dda228",
            "gold_dk": "#a57214",
            "ruby_hi": "#f43f5e",
            "ruby_mid": "#cb1938",
            "ruby_dk": "#870d23",
        }
        if is_starmie
        else {
            "bronze_mid": "#c99b4f",
            "bronze_hi": "#dfb96a",
            "bronze_dk": "#8d6529",
            "gold_hi": "#f4c84c",
            "gold_mid": "#e0b354",
            "gold_dk": "#a57214",
            "collar_gold": "#e2bd66",
            "ruby_hi": "#f43f5e",
            "ruby_mid": "#cb1938",
            "ruby_dk": "#870d23",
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
        flush_rim="gold_hi",
        flush_rim_width=0.024,
        flush_protrude=0.016,
    )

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
        """Thick beveled 5-pointed sculptural sea-star with raised central ridge & plump back shell."""
        cx, cy, cz_l = center
        body.tag = "body"
        # Seat hub sphere solidly behind gold medallion front plane (never pokes through bezel!)
        body.sphere((cx, cy + 0.032, cz_l), arm_w * 1.40, arm_d * 0.92, arm_w * 1.40, pal_mid, segs=15, rings=8)
        body.sphere((cx, cy + arm_d * 0.48, cz_l), arm_w * 1.24, arm_d * 0.95, arm_w * 1.24, pal_dk, segs=15, rings=7)

        profile = [
            (0.00, -1.00),
            (0.46, -0.78),
            (0.86, -0.34),
            (1.00, 0.02),
            (0.80, 0.46),
            (0.40, 0.84),
            (0.00, 0.98),
            (-0.40, 0.84),
            (-0.80, 0.46),
            (-1.00, 0.02),
            (-0.86, -0.34),
            (-0.46, -0.78),
        ]
        stations = [
            (0.04 * arm_len, arm_w * 1.06, arm_d * 1.02),
            (0.18 * arm_len, arm_w * 0.98, arm_d * 0.96),
            (0.34 * arm_len, arm_w * 0.86, arm_d * 0.88),
            (0.50 * arm_len, arm_w * 0.72, arm_d * 0.78),
            (0.66 * arm_len, arm_w * 0.56, arm_d * 0.65),
            (0.80 * arm_len, arm_w * 0.40, arm_d * 0.50),
            (0.92 * arm_len, arm_w * 0.24, arm_d * 0.34),
            (1.00 * arm_len, arm_w * 0.10, arm_d * 0.18),
        ]

        for k in range(5):
            body.tag = arm_tags[k]
            ang = math.radians(angle_offset_deg + k * 72.0)
            ux, uz = math.sin(ang), math.cos(ang)
            px, pz = math.cos(ang), -math.sin(ang)

            rings = []
            for dist, rw, rd in stations:
                ox = cx + ux * dist
                oz = cz_l + uz * dist
                ring = []
                for sx, sy in profile:
                    ring.append(Vector((ox + px * sx * rw, cy + sy * rd, oz + pz * sx * rw)))
                rings.append(ring)

            def _arm_pal(st_idx: int, i: int) -> str:
                if i in (0, 11):
                    return pal_hi
                if i in (1, 10):
                    return pal_hi if st_idx >= 3 else pal_mid
                if i in (4, 5, 6, 7):
                    return pal_dk
                return pal_mid

            body.loft(rings, _arm_pal, closed=True, cap_start=pal_dk, cap_end=pal_hi)
        body.tag = "body"

    def _faceted_ruby_gem(gx: float, gy: float, gz: float, rx: float, rz: float, depth: float):
        """Octagon-cut faceted ruby jewel crystal seated in a golden prong bezel."""
        with L.mat_slot(body, "metal"):
            n_g = 8
            seat_rings = []
            for dy, sc in ((0.026, 1.38), (0.008, 1.34), (-0.006, 1.18)):
                ring = []
                for i in range(n_g):
                    a = math.radians(22.5 + i * 45.0)
                    ring.append(Vector((gx + math.cos(a) * rx * sc, gy + dy, gz + math.sin(a) * rz * sc)))
                seat_rings.append(ring)
            body.loft(seat_rings, lambda k, _i: "gold_hi" if k >= 1 else "gold_dk", closed=True, cap_start="gold_dk", cap_end="gold_hi")

        with L.mat_slot(body, "emissive"):
            gem_stations = [
                (0.010, 0.96),
                (-0.006, 1.04),
                (-depth, 0.62),
            ]
            g_rings = []
            for dy, sc in gem_stations:
                ring = []
                for i in range(8):
                    a = math.radians(22.5 + i * 45.0)
                    ring.append(Vector((gx + math.cos(a) * rx * sc, gy + dy, gz + math.sin(a) * rz * sc)))
                g_rings.append(ring)
            body.loft(g_rings, lambda k, _i: "ruby_hi" if k >= 1 else "ruby_mid", closed=True, cap_start="ruby_dk", cap_end="ruby_hi")

    arm_tags = ["body", "arm_l", "leg_l", "leg_r", "arm_r"]
    with L.mat_slot(body, "matte"):
        if is_starmie:
            _sea_star_layer(
                (0.0, 0.035, cz),
                arm_len=0.55,
                arm_w=0.156,
                arm_d=0.128,
                angle_offset_deg=0.0,
                pal_hi="violet_hi",
                pal_mid="violet_mid",
                pal_dk="violet_dk",
                arm_tags=arm_tags,
            )
            _sea_star_layer(
                (0.0, 0.125, cz),
                arm_len=0.53,
                arm_w=0.146,
                arm_d=0.116,
                angle_offset_deg=36.0,
                pal_hi="indigo_hi",
                pal_mid="indigo_mid",
                pal_dk="indigo_dk",
                arm_tags=["tail"] * 5,
            )
        else:
            _sea_star_layer(
                (0.0, 0.040, cz),
                arm_len=0.565,
                arm_w=0.174,
                arm_d=0.142,
                angle_offset_deg=0.0,
                pal_hi="bronze_hi",
                pal_mid="bronze_mid",
                pal_dk="bronze_dk",
                arm_tags=arm_tags,
            )

    # --- ORNATE METALLIC GOLDEN RING / SUNBURST BEZEL & COLLAR BAND ---
    body.tag = "body"
    with L.mat_slot(body, "metal"):
        # Solid gold medallion cup seating Joe's flush face plate cleanly with zero gap
        body.sphere((0.0, -0.008, cz), 0.168, 0.118, 0.168, "gold_mid", segs=12, rings=8)

        n_bez = 12
        bez_stations = [
            (-0.112, 0.138, 0.138),
            (-0.088, 0.176, 0.176),
            (-0.042, 0.194, 0.194),
            (0.008, 0.186, 0.186),
            (0.056, 0.156, 0.156),
        ]
        bez_rings = []
        for y_b, rx_b, rz_b in bez_stations:
            bez_rings.append(
                [Vector((rx_b * math.cos(2 * math.pi * i / n_bez), y_b, cz + rz_b * math.sin(2 * math.pi * i / n_bez))) for i in range(n_bez)]
            )
        body.loft(
            bez_rings,
            lambda k, _i: "gold_hi" if k == 0 else ("gold_mid" if k < 3 else "gold_dk"),
            closed=True,
            cap_start="gold_mid",
            cap_end="gold_dk",
        )

        if is_starmie:
            # Ornate 10-pointed faceted golden sunburst collar rays radiating cleanly around bezel
            for s_i in range(10):
                ang = math.radians(s_i * 36.0)
                ux, uz = math.sin(ang), math.cos(ang)
                px, pz = math.cos(ang), -math.sin(ang)
                r_in, r_mid, r_tip = 0.155, 0.246, 0.312
                sun_rings = [
                    [
                        Vector((ux * r_in + px * 0.042, -0.076, cz + uz * r_in + pz * 0.042)),
                        Vector((ux * r_in, -0.098, cz + uz * r_in)),
                        Vector((ux * r_in - px * 0.042, -0.076, cz + uz * r_in - pz * 0.042)),
                        Vector((ux * r_in, 0.015, cz + uz * r_in)),
                    ],
                    [
                        Vector((ux * r_mid + px * 0.030, -0.062, cz + uz * r_mid + pz * 0.030)),
                        Vector((ux * r_mid, -0.084, cz + uz * r_mid)),
                        Vector((ux * r_mid - px * 0.030, -0.062, cz + uz * r_mid - pz * 0.030)),
                        Vector((ux * r_mid, 0.015, cz + uz * r_mid)),
                    ],
                    [
                        Vector((ux * r_tip + px * 0.008, -0.032, cz + uz * r_tip + pz * 0.008)),
                        Vector((ux * r_tip, -0.046, cz + uz * r_tip)),
                        Vector((ux * r_tip - px * 0.008, -0.032, cz + uz * r_tip - pz * 0.008)),
                        Vector((ux * r_tip, 0.012, cz + uz * r_tip)),
                    ],
                ]
                body.loft(sun_rings, lambda k, _i: "gold_hi" if k == 0 else "gold_mid", closed=True, cap_start="gold_dk", cap_end="gold_hi")
        else:
            # 5 sleek golden valley clasps cleanly seated into the star-arm valleys
            for v_i in range(5):
                ang = math.radians(36.0 + v_i * 72.0)
                ux, uz = math.sin(ang), math.cos(ang)
                px, pz = math.cos(ang), -math.sin(ang)
                tab_rings = [
                    [
                        Vector((ux * 0.160 + px * 0.032, -0.075, cz + uz * 0.160 + pz * 0.032)),
                        Vector((ux * 0.160, -0.092, cz + uz * 0.160)),
                        Vector((ux * 0.160 - px * 0.032, -0.075, cz + uz * 0.160 - pz * 0.032)),
                        Vector((ux * 0.160, 0.022, cz + uz * 0.160)),
                    ],
                    [
                        Vector((ux * 0.228 + px * 0.022, -0.036, cz + uz * 0.228 + pz * 0.022)),
                        Vector((ux * 0.228, -0.052, cz + uz * 0.228)),
                        Vector((ux * 0.228 - px * 0.022, -0.036, cz + uz * 0.228 - pz * 0.022)),
                        Vector((ux * 0.228, 0.018, cz + uz * 0.228)),
                    ],
                ]
                body.loft(tab_rings, "gold_mid", closed=True, cap_start="gold_dk", cap_end="gold_mid")

            # Iconic beveled golden metallic collar band wrapping cleanly across the lower-left limb
            body.tag = "leg_r"
            ang_ll = math.radians(216.0)
            ux_ll, uz_ll = math.sin(ang_ll), math.cos(ang_ll)
            px_ll, pz_ll = math.cos(ang_ll), -math.sin(ang_ll)
            col_prof = [
                (0.00, -1.00),
                (0.46, -0.78),
                (0.86, -0.34),
                (1.00, 0.02),
                (0.80, 0.46),
                (0.40, 0.84),
                (0.00, 0.98),
                (-0.40, 0.84),
                (-0.80, 0.46),
                (-1.00, 0.02),
                (-0.86, -0.34),
                (-0.46, -0.78),
            ]
            col_rings = []
            for dist, rw, rd in ((0.185, 0.168, 0.144), (0.210, 0.166, 0.144), (0.258, 0.158, 0.138), (0.282, 0.146, 0.128)):
                ox = ux_ll * dist
                oz = cz + uz_ll * dist
                col_rings.append(
                    [Vector((ox + px_ll * sx * rw, 0.040 + sy * rd, oz + pz_ll * sx * rw)) for sx, sy in col_prof]
                )
            body.loft(
                col_rings,
                lambda k, _i: "collar_gold" if k in (1, 2) else "gold_mid",
                closed=True,
                cap_start="gold_mid",
                cap_end="gold_mid",
            )
            body.tag = "body"

    # --- FACETED RUBY CORE JEWEL ACCENTS ---
    body.tag = "body"
    _faceted_ruby_gem(0.0, -0.106, cz - 0.172, 0.044, 0.048, 0.024)
    if is_starmie:
        _faceted_ruby_gem(0.0, -0.104, cz + 0.172, 0.042, 0.046, 0.024)

    bones = [
        ("Root", None, (0.0, 0.040, 0.14), (0.0, 0.040, cz)),
        ("Body", "Root", (0.0, 0.040, cz), (0.0, 0.040, cz + 0.26)),
        ("Head", "Body", (0.0, 0.040, cz + 0.14), (0.0, 0.040, cz + 0.44)),
        ("Tail", "Body", (0.0, 0.125, cz), (0.0, 0.30, cz)),
        ("Arm.L", "Body", (0.14, 0.040, cz + 0.04), (0.46, 0.040, cz + 0.14)),
        ("Arm.R", "Body", (-0.14, 0.040, cz + 0.04), (-0.46, 0.040, cz + 0.14)),
        ("Leg.L", "Body", (0.08, 0.040, cz - 0.10), (0.28, 0.040, cz - 0.40)),
        ("Leg.R", "Body", (-0.08, 0.040, cz - 0.10), (-0.28, 0.040, cz - 0.40)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="starfish", face_target=(0.0, -0.14, cz))


# --------------------------------------------------------------------------------------
# 21. #109 Koffing (v37 volcanic royal-purple gas mine + flared craters + bold skull)
# --------------------------------------------------------------------------------------
def build_koffing_overhaul(spec: dict):
    c = (0.0, 0.0, 0.50)
    r = 0.292
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gas_royal": "#8b5fb4",
            "gas_shade": "#59387d",
            "gas_rim": "#a982cf",
            "gas_pit": "#251538",
            "skull_yel": "#f3edc2",
            "skull_sh": "#d6cc96",
            "smog_core": "#cbc77a",
            "smog_puff": "#eae7b6",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r * 0.992, r * 0.992, r * 0.992),
        flush_scale=(0.64, 0.58),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )

    def _volcano_crater(dir_v: tuple[float, float, float], base_r: float, lip_r: float, height: float):
        """Flared volcanic gas crater deeply rooted inside the mine sphere with dark-violet pit."""
        d = Vector(dir_v).normalized()
        u, v = core.ortho_frame(d, Vector((0.0, 0.0, 1.0)))
        c_v = Vector(c)
        stations = (
            (r * 0.72, base_r * 1.48, "gas_shade"),
            (r * 0.96, base_r * 1.28, "gas_shade"),
            (r + height * 0.46, base_r * 0.98, "gas_royal"),
            (r + height * 0.86, lip_r * 1.08, "gas_rim"),
            (r + height * 1.02, lip_r * 1.00, "gas_rim"),
            (r + height * 0.96, lip_r * 0.66, "gas_pit"),
            (r + height * 0.34, lip_r * 0.34, "gas_pit"),
        )
        rings = [core.axis_ring(c_v + d * dist, u, v, rad, rad, 12) for dist, rad, _ in stations]
        pals = [p for _, _, p in stations]
        body.loft(
            rings,
            lambda k, _i: pals[min(k + 1, len(pals) - 1)],
            closed=True,
            cap_start="gas_shade",
            cap_end="gas_pit",
        )

    def _sculpt_skull_emblem():
        """Bold symmetric cream-yellow skull-and-crossbones warning emblem below Joe's chin."""
        d_sk = Vector((0.0, -0.74, -0.67)).normalized()
        u_sk = Vector((1.0, 0.0, 0.0))
        v_sk = d_sk.cross(u_sk).normalized()
        p_sk = Vector(c) + d_sk * (r * 0.98)

        def sk_pt(lx: float, ly: float, lz: float) -> Vector:
            return p_sk + u_sk * lx + v_sk * ly + d_sk * lz

        # Rounded faceted skull cranium dome seated deeply into sphere
        dome_rings = []
        for lz, rx, ry in (
            (-0.020, 0.056, 0.044),
            (0.002, 0.054, 0.042),
            (0.015, 0.046, 0.036),
            (0.023, 0.028, 0.022),
        ):
            ring = []
            for i in range(10):
                th = 2.0 * math.pi * i / 10.0
                ring.append(sk_pt(math.cos(th) * rx, 0.018 + math.sin(th) * ry, lz))
            dome_rings.append(ring)
        body.loft(dome_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

        # Crisp lower jaw block with subtle teeth notches
        jaw_rings = []
        for lz, rx, ry in (
            (-0.020, 0.034, 0.022),
            (0.004, 0.033, 0.021),
            (0.016, 0.028, 0.018),
            (0.021, 0.020, 0.013),
        ):
            ring = []
            for i in range(8):
                th = 2.0 * math.pi * i / 8.0
                ring.append(sk_pt(math.cos(th) * rx, -0.015 + math.sin(th) * ry, lz))
            jaw_rings.append(ring)
        body.loft(jaw_rings, lambda k, _i: "skull_sh" if k == 0 else "skull_yel", closed=True, cap_start="skull_sh", cap_end="skull_yel")

        # Symmetric dark-violet hollow eye sockets + nasal triangle seated flush on skull face
        for s in (1, -1):
            eye_rings = []
            for lz, rad in ((0.012, 0.013), (0.025, 0.012)):
                ring = []
                for i in range(6):
                    th = 2.0 * math.pi * i / 6.0
                    ring.append(sk_pt(0.021 * s + math.cos(th) * rad, 0.020 + math.sin(th) * rad * 0.92, lz))
                eye_rings.append(ring)
            body.loft(eye_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

        nose_rings = [
            [sk_pt(0.0, 0.007, 0.014), sk_pt(-0.008, -0.004, 0.014), sk_pt(0.008, -0.004, 0.014)],
            [sk_pt(0.0, 0.006, 0.025), sk_pt(-0.007, -0.003, 0.025), sk_pt(0.007, -0.003, 0.025)],
        ]
        body.loft(nose_rings, lambda _k, _i: "gas_pit", closed=True, cap_start="gas_pit", cap_end="gas_pit")

        # Bold symmetric crossed femurs with flared double-condyle bone ends hugging belly curve
        for s in (1, -1):
            p0 = sk_pt(-0.072 * s, -0.062, -0.012)
            pm = sk_pt(0.0, -0.034, 0.013)
            p1 = sk_pt(0.072 * s, -0.006, -0.012)
            L.catmull_tube(
                body,
                [p0, pm, p1],
                [(0.015, 0.013), (0.013, 0.011), (0.015, 0.013)],
                segs=8,
                samples=2,
                pal_fn="skull_yel",
                cap_start="skull_sh",
                cap_end="skull_sh",
            )
            for end_x, end_y in ((-0.075 * s, -0.064), (0.075 * s, -0.004)):
                for dx_c, dy_c in ((-0.007 * s, 0.007), (0.007 * s, -0.007)):
                    body.sphere(
                        sk_pt(end_x + dx_c, end_y + dy_c, -0.007),
                        0.014,
                        0.014,
                        0.013,
                        "skull_sh",
                        segs=7,
                        rings=5,
                    )

    with L.mat_slot(body, "matte"):
        body.tag = "body"
        # Chunky jewel-like royal-purple gas-mine sphere (20x12 flat-shaded facets)
        body.sphere(c, r, r, r, "gas_royal", segs=20, rings=12)

        # Bristling flared volcanic gas craters around the body (clear of Joe face & skull)
        for dx, dy, dz, br, lr, vh in (
            (-0.74, 0.10, 0.66, 0.068, 0.084, 0.072),
            (0.74, 0.10, 0.66, 0.068, 0.084, 0.072),
            (0.00, 0.32, 0.95, 0.064, 0.078, 0.066),
            (-0.90, 0.40, -0.16, 0.060, 0.074, 0.062),
            (0.90, 0.40, -0.16, 0.060, 0.074, 0.062),
            (-0.74, -0.32, -0.59, 0.058, 0.070, 0.058),
            (0.74, -0.32, -0.59, 0.058, 0.070, 0.058),
            (0.00, 0.84, -0.54, 0.060, 0.072, 0.060),
            (0.00, 0.96, 0.24, 0.060, 0.072, 0.060),
        ):
            _volcano_crater((dx, dy, dz), br, lr, vh)

        _sculpt_skull_emblem()

        # 2 detached billowing chartreuse/olive-cream faceted smog clouds drifting organically
        smog_clouds = (
            (
                ((-0.37, 0.06, 0.81), 0.052, "smog_core"),
                ((-0.44, 0.09, 0.87), 0.082, "smog_core"),
                ((-0.39, 0.12, 0.95), 0.062, "smog_puff"),
                ((-0.52, 0.06, 0.92), 0.070, "smog_puff"),
                ((-0.49, 0.04, 0.82), 0.046, "smog_core"),
                ((-0.57, 0.10, 0.99), 0.048, "smog_puff"),
                ((-0.45, 0.13, 1.01), 0.044, "smog_puff"),
                ((-0.62, 0.08, 0.93), 0.036, "smog_puff"),
            ),
            (
                ((0.36, 0.05, 0.78), 0.048, "smog_core"),
                ((0.43, 0.08, 0.83), 0.074, "smog_core"),
                ((0.39, 0.11, 0.90), 0.058, "smog_puff"),
                ((0.50, 0.06, 0.87), 0.062, "smog_puff"),
                ((0.48, 0.04, 0.77), 0.044, "smog_core"),
                ((0.56, 0.09, 0.92), 0.042, "smog_puff"),
                ((0.46, 0.12, 0.95), 0.038, "smog_puff"),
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
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sea_sky",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=16,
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
        # Cute protruding tubular sky-blue seahorse snout as a SINGLE watertight closed manifold loft
        # (smooth outer shaft -> rounded flared trumpet rim -> recessed front-facing dark nozzle bore!)
        sn_u, sn_v = Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0))
        sn_prof = [
            (0.50, 0.72, 0.042, 0.038),
            (0.86, 0.73, 0.034, 0.031),
            (1.24, 0.74, 0.028, 0.026),
            (1.64, 0.75, 0.026, 0.024),
            (2.02, 0.76, 0.028, 0.026),
            (2.22, 0.77, 0.039, 0.037),
            (2.30, 0.77, 0.041, 0.039),
            (2.33, 0.77, 0.034, 0.032),
            (2.30, 0.77, 0.025, 0.023),
            (2.14, 0.76, 0.017, 0.016),
        ]
        sn_rings = [
            core.axis_ring(
                Vector((0.0, head_c[1] - head_r[1] * fy, head_c[2] - head_r[2] * fz)),
                sn_u,
                sn_v,
                rx,
                rz,
                12,
            )
            for fy, fz, rx, rz in sn_prof
        ]
        body.loft(
            sn_rings,
            lambda k, _i: "sea_deep" if k >= 7 else ("sea_ice" if k >= 5 else "sea_sky"),
            closed=True,
            cap_start="sea_sky",
            cap_end="sea_deep",
        )

        # Twin sleek spiky sky-blue cheek crest fins deeply seated inside skull
        for side in (1, -1):
            cf_root = [
                (0.060 * side, head_c[1] + 0.02, head_c[2] + 0.065),
                (0.070 * side, head_c[1] + 0.02, head_c[2] + 0.016),
                (0.068 * side, head_c[1] + 0.02, head_c[2] - 0.032),
                (0.056 * side, head_c[1] + 0.02, head_c[2] - 0.072),
            ]
            cf_tip = [
                (0.242 * side, head_c[1] + 0.13, head_c[2] + 0.145),
                (0.268 * side, head_c[1] + 0.17, head_c[2] + 0.048),
                (0.246 * side, head_c[1] + 0.16, head_c[2] - 0.040),
                (0.194 * side, head_c[1] + 0.12, head_c[2] - 0.098),
            ]
            _webbed_fin(
                cf_root,
                cf_tip,
                Vector((0.35 * side, 0.80, 0.48)),
                0.024,
                0.008,
                lambda r, j, _c: "sea_deep" if r == 0 else ("sea_ice" if r >= 3 and j % 2 == 1 else "sea_sky"),
                "sea_deep",
                rows=4,
                sub=2,
                scallop=0.22,
                wave=0.008,
            )
            for r_pt, t_pt in zip(cf_root, cf_tip):
                body.cone(r_pt, Vector(r_pt).lerp(Vector(t_pt), 1.04), 0.013, "sea_deep", segs=6)

        # Sleek spiky crown crest fin deeply seated inside top of skull
        hc_root = [
            (0.0, head_c[1] - 0.01, head_c[2] + 0.060),
            (0.0, head_c[1] + 0.03, head_c[2] + 0.058),
            (0.0, head_c[1] + 0.07, head_c[2] + 0.042),
        ]
        hc_tip = [
            (0.0, head_c[1] + 0.07, head_c[2] + head_r[2] + 0.125),
            (0.0, head_c[1] + 0.15, head_c[2] + head_r[2] + 0.088),
            (0.0, head_c[1] + 0.19, head_c[2] + head_r[2] + 0.015),
        ]
        _webbed_fin(
            hc_root,
            hc_tip,
            Vector((1.0, 0.0, 0.0)),
            0.024,
            0.008,
            lambda r, _j, _c: "sea_deep" if r == 0 else "sea_sky",
            "sea_deep",
            rows=4,
            sub=2,
            scallop=0.22,
            wave=0.0,
        )
        for r_pt, t_pt in zip(hc_root, hc_tip):
            body.cone(r_pt, Vector(r_pt).lerp(Vector(t_pt), 1.04), 0.013, "sea_deep", segs=6)

    # Plump S-curved sky-blue body + distinct slender neck + tightly-coiled spiral tail
    ctrl = [
        (0.0, -0.055, head_c[2] - 0.095),
        (0.0, -0.065, 0.44),
        (0.0, -0.04, 0.28),
        (0.0, 0.09, 0.15),
        (0.0, 0.25, 0.11),
        (0.0, 0.37, 0.19),
        (0.0, 0.35, 0.31),
        (0.0, 0.24, 0.32),
        (0.0, 0.20, 0.24),
        (0.0, 0.26, 0.20),
    ]
    rads = [0.086, 0.152, 0.164, 0.122, 0.084, 0.060, 0.044, 0.032, 0.022, 0.015]

    def _horsea_belly_pal(k: int, _i: int, c_mid: Vector, p_mid: Vector) -> str:
        if 6 <= k <= 23:
            n = (p_mid - c_mid).normalized()
            # Strictly L/R symmetric front arc check
            if abs(n.x) < 0.68 and n.y < -0.18:
                return "sea_rib" if k in (8, 12, 16, 20, 23) else "sea_belly"
        return "sea_sky"

    with L.mat_slot(body, "matte"):
        pts, _ = L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=22,
            samples=6,
            tag_fn=lambda t: "tail" if t > 0.56 else "body",
            cap_start="sea_sky",
            cap_end="sea_sky",
            pal_pos_fn=_horsea_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.56)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.26, b_a="Body", b_b="Tail")

        # Flush sculpted cream-yellow horizontally-ribbed belly segments on front (-Y) arc
        body.tag = "body"
        rv_pts = core.catmull([Vector((r, r, 0.0)) for r in rads], samples=6)
        x_ax = Vector((1.0, 0.0, 0.0))
        for idx_s in (8, 11, 14, 17, 20):
            cp = pts[idx_s]
            rr = rv_pts[idx_s].x
            tan = (pts[min(idx_s + 1, len(pts) - 1)] - pts[max(idx_s - 1, 0)]).normalized()
            fwd = x_ax.cross(tan).normalized()
            if fwd.y > 0.0:
                fwd = -fwd
            rib_rings = []
            for t_off, dr_off in ((-0.020, -0.015), (-0.011, 0.011), (0.011, 0.012), (0.020, -0.015)):
                ring = []
                for i in range(11):
                    ang = -0.82 + 1.64 * i / 10.0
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

        # Layered webbed translucent sky-blue fan dorsal fin solidly seated along the back
        d_root = [
            (0.0, 0.01, 0.50),
            (0.0, 0.04, 0.44),
            (0.0, 0.07, 0.37),
            (0.0, 0.10, 0.30),
        ]
        d_tip = [
            (0.0, 0.30, 0.65),
            (0.0, 0.38, 0.54),
            (0.0, 0.40, 0.41),
            (0.0, 0.34, 0.29),
        ]
        _webbed_fin(
            d_root,
            d_tip,
            Vector((1.0, 0.0, 0.0)),
            0.028,
            0.009,
            lambda r, j, _c: "sea_deep" if r == 0 else ("sea_sky" if j % 2 == 0 or r == 1 else "sea_ice"),
            "sea_deep",
            rows=6,
            sub=3,
            scallop=0.18,
            wave=0.015,
        )
        d_tip_in = [Vector(r_pt).lerp(Vector(t_pt), 0.66) for r_pt, t_pt in zip(d_root, d_tip)]
        _webbed_fin(
            d_root,
            d_tip_in,
            Vector((1.0, 0.0, 0.0)),
            0.032,
            0.016,
            lambda r, _j, _c: "sea_deep" if r <= 1 else "sea_sky",
            "sea_sky",
            rows=3,
            sub=2,
            scallop=0.10,
            wave=0.006,
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.05, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, -0.05, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.35, 0.19)),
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
            "sd_ceru": "#3b8fd9",
            "sd_deep": "#1f5494",
            "sd_aqua": "#64b3ec",
            "sd_web": "#cde6f5",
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
        sculpt_segs=16,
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
        # Sleek elongated tubular dragon snout as a SINGLE watertight closed manifold loft
        # (smooth outer shaft -> rounded flared trumpet rim -> recessed front-facing dark nozzle bore!)
        sn_u, sn_v = Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0))
        sn_prof = [
            (0.50, 0.72, 0.042, 0.038),
            (0.90, 0.73, 0.034, 0.031),
            (1.32, 0.74, 0.028, 0.026),
            (1.76, 0.75, 0.025, 0.023),
            (2.20, 0.76, 0.026, 0.024),
            (2.46, 0.77, 0.038, 0.035),
            (2.54, 0.77, 0.040, 0.037),
            (2.57, 0.77, 0.033, 0.030),
            (2.54, 0.77, 0.024, 0.022),
            (2.38, 0.76, 0.016, 0.015),
        ]
        sn_rings = [
            core.axis_ring(
                Vector((0.0, head_c[1] - head_r[1] * fy, head_c[2] - head_r[2] * fz)),
                sn_u,
                sn_v,
                rx,
                rz,
                12,
            )
            for fy, fz, rx, rz in sn_prof
        ]
        body.loft(
            sn_rings,
            lambda k, _i: "sd_deep" if k >= 7 else ("sd_aqua" if k >= 5 else "sd_ceru"),
            closed=True,
            cap_start="sd_ceru",
            cap_end="sd_deep",
        )

        # Fierce multi-spined dragon cheek/ear fins deeply seated in skull
        for side in (1, -1):
            cf_root = [
                (0.055 * side, head_c[1] + 0.02, head_c[2] + 0.072),
                (0.068 * side, head_c[1] + 0.02, head_c[2] + 0.010),
                (0.064 * side, head_c[1] + 0.02, head_c[2] - 0.054),
            ]
            cf_mid = [
                (0.200 * side, head_c[1] + 0.14, head_c[2] + 0.140),
                (0.225 * side, head_c[1] + 0.16, head_c[2] + 0.026),
                (0.185 * side, head_c[1] + 0.14, head_c[2] - 0.080),
            ]
            cf_tip = [
                (0.320 * side, head_c[1] + 0.25, head_c[2] + 0.195),
                (0.355 * side, head_c[1] + 0.28, head_c[2] + 0.045),
                (0.285 * side, head_c[1] + 0.23, head_c[2] - 0.105),
            ]
            _dragon_web(
                cf_root,
                cf_tip,
                Vector((0.35 * side, 0.72, 0.58)),
                0.028,
                0.010,
                lambda r, j, _c: "sd_deep" if r == 0 else ("sd_aqua" if r >= 4 and j % 2 == 1 else "sd_ceru"),
                "sd_deep",
                rows=4,
                sub=2,
                scallop=0.26,
                arch=0.016,
                flip_faces=(side == -1),
            )
            for r_pt, m_pt, t_pt in zip(cf_root, cf_mid, cf_tip):
                L.catmull_tube(
                    body,
                    [r_pt, m_pt, Vector(m_pt).lerp(Vector(t_pt), 1.12)],
                    [(0.020, 0.020), (0.013, 0.013), (0.004, 0.004)],
                    segs=7,
                    samples=2,
                    pal_fn="sd_deep",
                    cap_start="sd_deep",
                    cap_end="sd_deep",
                )

        # Fierce 3-spined swept dragon crown crest deeply seated in top of skull
        crown_roots = [
            (-0.042, head_c[1] + 0.02, head_c[2] + 0.068),
            (0.0, head_c[1] + 0.01, head_c[2] + 0.072),
            (0.042, head_c[1] + 0.02, head_c[2] + 0.068),
        ]
        crown_mids = [
            (-0.115, head_c[1] + 0.14, head_c[2] + 0.220),
            (0.0, head_c[1] + 0.13, head_c[2] + 0.250),
            (0.115, head_c[1] + 0.14, head_c[2] + 0.220),
        ]
        crown_tips = [
            (-0.185, head_c[1] + 0.28, head_c[2] + 0.310),
            (0.0, head_c[1] + 0.27, head_c[2] + 0.350),
            (0.185, head_c[1] + 0.28, head_c[2] + 0.310),
        ]
        _dragon_web(
            crown_roots,
            [Vector(m).lerp(Vector(t), 0.72) for m, t in zip(crown_mids, crown_tips)],
            Vector((0.0, -0.82, 0.56)),
            0.028,
            0.010,
            lambda r, _j, _c: "sd_deep" if r <= 1 else "sd_ceru",
            "sd_deep",
            rows=4,
            sub=2,
            scallop=0.26,
            arch=0.014,
        )
        for r_pt, m_pt, t_pt in zip(crown_roots, crown_mids, crown_tips):
            L.catmull_tube(
                body,
                [r_pt, m_pt, t_pt],
                [(0.022, 0.022), (0.014, 0.014), (0.004, 0.004)],
                segs=7,
                samples=2,
                pal_fn="sd_deep",
                cap_start="sd_deep",
                cap_end="sd_deep",
            )

    # Proud S-arched armored cerulean chest + slender neck + dramatically curled tight spiral tail
    ctrl = [
        (0.0, -0.06, head_c[2] - 0.095),
        (0.0, -0.075, 0.47),
        (0.0, -0.04, 0.29),
        (0.0, 0.09, 0.15),
        (0.0, 0.26, 0.11),
        (0.0, 0.39, 0.19),
        (0.0, 0.37, 0.32),
        (0.0, 0.26, 0.34),
        (0.0, 0.20, 0.24),
        (0.0, 0.27, 0.19),
    ]
    rads = [0.090, 0.164, 0.176, 0.128, 0.088, 0.064, 0.046, 0.034, 0.024, 0.016]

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
            segs=22,
            samples=6,
            tag_fn=lambda t: "tail" if t > 0.52 else "body",
            cap_start="sd_ceru",
            cap_end="sd_ceru",
            pal_pos_fn=_seadra_belly_pal,
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.52)
        p_seam = tuple(pts[seam_i])
        w_body, w_tail = L._radial_seam_weight_fns(pts[seam_i], half_w=0.28, b_a="Body", b_b="Tail")

        # Sculpted horizontal cream-yellow armored belly plates on front (-Y) arc (strictly L/R symmetric)
        body.tag = "body"
        rv_pts = core.catmull([Vector((r, r, 0.0)) for r in rads], samples=6)
        x_ax = Vector((1.0, 0.0, 0.0))
        for idx_s in (7, 10, 13, 16, 19, 22):
            cp = pts[idx_s]
            rr = rv_pts[idx_s].x
            tan = (pts[min(idx_s + 1, len(pts) - 1)] - pts[max(idx_s - 1, 0)]).normalized()
            fwd = x_ax.cross(tan).normalized()
            if fwd.y > 0.0:
                fwd = -fwd
            p_rings = []
            for t_off, dr_off in ((-0.021, -0.015), (-0.012, 0.011), (0.012, 0.012), (0.021, -0.015)):
                ring = []
                for i in range(13):
                    ang = -0.84 + 1.68 * i / 12.0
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
            L.curved_blade(body, sp_base, sp_mid, sp_tip, 0.044, 0.032, 0.022, "sd_deep", "sd_ceru", up_hint=Vector((1, 0, 0)))

        # Sweeping thick sculpted multi-pronged barbed dragon wings (rooted deep in back/flanks)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            w_roots = [
                (0.045 * side, 0.01, 0.56),
                (0.060 * side, 0.03, 0.49),
                (0.062 * side, 0.05, 0.41),
                (0.050 * side, 0.07, 0.34),
            ]
            w_mids = [
                (0.200 * side, 0.22, 0.68),
                (0.235 * side, 0.25, 0.54),
                (0.220 * side, 0.26, 0.40),
                (0.175 * side, 0.24, 0.27),
            ]
            w_tips = [
                (0.360 * side, 0.42, 0.77),
                (0.410 * side, 0.46, 0.56),
                (0.375 * side, 0.45, 0.36),
                (0.285 * side, 0.39, 0.19),
            ]
            # Thick 3D sculpted webbed dragon wing sheet sweeping backward & outward
            _dragon_web(
                w_roots,
                [Vector(m).lerp(Vector(t), 0.84) for m, t in zip(w_mids, w_tips)],
                Vector((0.35 * side, 0.82, 0.44)),
                0.032,
                0.011,
                lambda r, j, _c: "sd_ceru" if r <= 1 else ("sd_aqua" if r == 2 else "sd_web"),
                "sd_deep",
                rows=5,
                sub=3,
                scallop=0.28,
                arch=0.024,
                flip_faces=(side == -1),
            )
            # 4 thick barbed wing spines sweeping through the web to sharp dragon claws
            for r_pt, m_pt, t_pt in zip(w_roots, w_mids, w_tips):
                L.catmull_tube(
                    body,
                    [r_pt, m_pt, t_pt],
                    [(0.025, 0.024), (0.016, 0.015), (0.004, 0.004)],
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
        ("Arm.L", "Body", (0.05, 0.04, 0.46), (0.34, 0.38, 0.52)),
        ("Arm.R", "Body", (-0.05, 0.04, 0.46), (-0.34, 0.38, 0.52)),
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
    head_c = (0.0, -0.04, 0.85)
    head_r = (0.162, 0.152, 0.142)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "mm_rose": "#f8d9e4",
            "mm_ivory": "#faf3f6",
            "mm_crimson": "#e03d6e",
            "mm_pink": "#ef5786",
            "mm_royal": "#244b96",
            "mm_royal_dk": "#18336b",
            "mm_glove_sh": "#dfd8e5",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="mm_rose",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    # Twin swept-back jagged royal-blue jester-hat hair horns + glossy pink cheek-dots
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Deeply seated faceted royal-blue jester horn crest (3 sharp swept-back prongs)
            def _jester_prong(base_pt, mid_pt, tip_pt, w0, w1, th0):
                b = Vector((base_pt[0] * side, base_pt[1], base_pt[2]))
                m = Vector((mid_pt[0] * side, mid_pt[1], mid_pt[2]))
                t = Vector((tip_pt[0] * side, tip_pt[1], tip_pt[2]))
                ctrl_m = m * 2.0 - (b + t) * 0.5
                pts = [b * ((1.0 - s) ** 2) + ctrl_m * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.28, 0.56, 0.82, 1.0)]
                widths = [w0, w0 * 0.45 + w1 * 0.65, w1, w1 * 0.52, 0.008]
                thicks = [th0, th0 * 0.88, th0 * 0.72, th0 * 0.44, 0.006]
                rings = []
                for idx_p, p in enumerate(pts):
                    tan = pts[min(idx_p + 1, 4)] - pts[max(idx_p - 1, 0)]
                    u, v = core.ortho_frame(tan, Vector((0.0, 1.0, 0.25)))
                    hw, ht = widths[idx_p] * 0.5, thicks[idx_p] * 0.5
                    ring = [
                        p + u * hw - v * (ht * 0.10),
                        p + u * (hw * 0.36) + v * (ht * 0.86),
                        p - u * (hw * 0.36) + v * (ht * 0.86),
                        p - u * hw - v * (ht * 0.10),
                        p - u * (hw * 0.36) - v * (ht * 0.82),
                        p + u * (hw * 0.36) - v * (ht * 0.82),
                    ]
                    if side == -1:
                        ring.reverse()
                    rings.append(ring)
                vr = body.loft(
                    rings,
                    lambda k, _i: "mm_royal_dk" if k == 0 else "mm_royal",
                    closed=True,
                    cap_start="mm_royal_dk",
                    cap_end="mm_royal",
                )

            # Main sweeping upper jester horn curving out, back, and slightly hooked down
            _jester_prong((0.062, head_c[1] + 0.02, head_c[2] + 0.045), (0.265, head_c[1] + 0.06, head_c[2] + 0.220), (0.435, head_c[1] + 0.12, head_c[2] + 0.195), 0.138, 0.108, 0.108)
            # Mid jagged outward-back jester prong
            _jester_prong((0.078, head_c[1] + 0.03, head_c[2] + 0.028), (0.240, head_c[1] + 0.07, head_c[2] + 0.105), (0.375, head_c[1] + 0.11, head_c[2] + 0.065), 0.114, 0.086, 0.086)
            # Lower swept-back jester tuft prong
            _jester_prong((0.074, head_c[1] + 0.04, head_c[2] + 0.005), (0.190, head_c[1] + 0.08, head_c[2] + 0.018), (0.285, head_c[1] + 0.12, head_c[2] - 0.035), 0.090, 0.066, 0.068)

    with L.mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.128 * side, head_c[1] - 0.072, head_c[2] - 0.026), 0.038, 0.024, 0.038, "mm_pink", segs=10, rings=6)

    # Plump pale-rose-white Gen-1 torso (18 segs, closed=True) + flush faceted crimson-pink circular chest spot
    body.tag = "body"
    hip_z, top_z = 0.30, 0.68
    segs = 18
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.175, 0.165, 0.175),
            (hip_z + 0.04, 0.00, 0.242, 0.228, 0.234),
            (hip_z + 0.12, -0.01, 0.278, 0.258, 0.264),
            (hip_z + 0.20, -0.01, 0.282, 0.262, 0.268),
            (hip_z + 0.27, -0.02, 0.244, 0.226, 0.234),
            (hip_z + 0.33, -0.03, 0.168, 0.156, 0.162),
            (top_z, -0.04, 0.098, 0.094, 0.098),
        ],
        pf=0.94,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, segs) for z in torso.z], lambda _k, _i: "mm_ivory", closed=True, cap_start="mm_ivory", cap_end="mm_ivory")
        L.neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.095, 0.090, head_c, (1, 1, 1), "mm_rose", head_r=head_r)

    with L.mat_slot(body, "gloss"):
        # Bold flush-beveled crimson-pink circular chest spot conformed to front belly curvature
        spot_cz = hip_z + 0.195
        spot_r = 0.116
        spot_rings = []
        for frac, out_off in ((1.00, -0.022), (0.98, 0.004), (0.72, 0.008), (0.35, 0.010)):
            ring = []
            for i in range(16):
                th = 2.0 * math.pi * i / 16.0
                sx = math.cos(th) * spot_r * frac
                sz = spot_cz + math.sin(th) * spot_r * frac
                sy = torso.front_y(sx, sz) - out_off
                ring.append(Vector((sx, sy, sz)))
            spot_rings.append(ring)
        vr_sp = body.loft(spot_rings, lambda _k, _i: "mm_crimson", closed=True, cap_start="mm_crimson")
        c_front_y = torso.front_y(0.0, spot_cz) - 0.011
        body.fan(vr_sp[-1], Vector((0.0, c_front_y, spot_cz)), "mm_crimson", closed=True)

        # Chunky crimson-pink spherical shoulder & hip joints seamlessly seating limbs
        for side in (1, -1):
            body.sphere((0.228 * side, -0.01, 0.60), 0.112, 0.108, 0.108, "mm_crimson", segs=14, rings=8)
            body.sphere((0.156 * side, 0.00, hip_z + 0.01), 0.106, 0.102, 0.102, "mm_crimson", segs=12, rings=7)

    # Sturdy pale-rose legs + chunky pink knee joints + curled-toe royal-blue jester shoes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.176 * side
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [
                    Vector((0.156 * side, 0.00, hip_z)),
                    Vector((lx * 1.08, -0.045, 0.185)),
                    Vector((lx, -0.01, 0.058)),
                ],
                [(0.058, 0.056), (0.050, 0.048), (0.050, 0.048)],
                segs=10,
                samples=2,
                pal_fn="mm_rose",
                cap_start="mm_rose",
                cap_end="mm_royal",
            )
            # Royal-blue jester shoe body + dark royal sole + curled-up toe
            body.sphere((lx, -0.052, 0.048), 0.072, 0.116, 0.048, "mm_royal", segs=12, rings=7)
            body.sphere((lx, -0.056, 0.018), 0.070, 0.112, 0.018, "mm_royal_dk", segs=10, rings=4)
            body.sphere((lx, -0.005, 0.076), 0.062, 0.062, 0.028, "mm_royal", segs=10, rings=4)
            curl_pts = [
                Vector((lx, -0.125, 0.046)),
                Vector((lx, -0.205, 0.072)),
                Vector((lx, -0.232, 0.132)),
                Vector((lx, -0.188, 0.168)),
            ]
            L.catmull_tube(
                body,
                curl_pts,
                [(0.048, 0.044), (0.036, 0.034), (0.024, 0.023), (0.016, 0.016)],
                segs=8,
                samples=2,
                pal_fn="mm_royal",
                cap_start="mm_royal",
                cap_end="mm_royal",
            )
            body.sphere((lx, -0.188, 0.168), 0.024, 0.024, 0.024, "mm_royal", segs=8, rings=5)
        with L.mat_slot(body, "gloss"):
            body.sphere((lx * 1.08, -0.048, 0.185), 0.068, 0.068, 0.066, "mm_crimson", segs=12, rings=7)

    # Sturdy pale-rose arms + expressive oversized 5-fingered white mime-glove hands (invisible-wall pose)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.228 * side, -0.01, 0.60))
        el = Vector((0.375 * side, -0.07, 0.54))
        wr = Vector((0.345 * side, -0.26, 0.67))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.054, 0.054), (0.048, 0.048), (0.050, 0.050)],
                segs=10,
                samples=2,
                pal_fn="mm_rose",
                cap_start="mm_rose",
                cap_end="mm_glove_sh",
            )
            # Flared mime-glove cuff collar + broad sculpted palm pressing forward (-Y invisible wall)
            cuff_p0 = wr + Vector((0.0, 0.020, -0.014))
            cuff_p1 = wr + Vector((0.0, -0.008, 0.006))
            L.catmull_tube(
                body,
                [cuff_p0, cuff_p1],
                [(0.060, 0.052), (0.068, 0.056)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "mm_glove_sh" if k == 0 else "mm_ivory",
                cap_start="mm_glove_sh",
                cap_end="mm_ivory",
            )
            palm_c = wr + Vector((0.0, -0.022, 0.036))
            body.sphere(palm_c, 0.088, 0.040, 0.088, "mm_ivory", segs=12, rings=7)

            # Articulated splayed thumb pointing inward-up
            th_p0 = palm_c + Vector((-0.062 * side, -0.004, 0.014))
            th_p1 = palm_c + Vector((-0.105 * side, -0.010, 0.050))
            th_p2 = palm_c + Vector((-0.132 * side, -0.014, 0.088))
            L.catmull_tube(
                body,
                [th_p0, th_p1, th_p2],
                [(0.026, 0.024), (0.023, 0.021), (0.019, 0.018)],
                segs=7,
                samples=2,
                pal_fn="mm_ivory",
                cap_start="mm_ivory",
                cap_end="mm_ivory",
            )
            body.sphere(th_p2, 0.021, 0.019, 0.021, "mm_ivory", segs=7, rings=4)

            # 4 oversized articulated fingers fanned against the invisible glass wall
            for f_ang, f_len in ((-0.46, 0.118), (-0.15, 0.132), (0.16, 0.128), (0.48, 0.112)):
                fx = math.sin(f_ang) * 0.072 + 0.010 * side
                fz = math.cos(f_ang) * 0.072
                f_p0 = palm_c + Vector((fx * 0.65, -0.004, fz * 0.65))
                f_p1 = palm_c + Vector((fx * (0.65 + f_len * 4.2), -0.008, fz * (0.65 + f_len * 4.2)))
                f_p2 = palm_c + Vector((fx * (0.65 + f_len * 8.2), -0.012, fz * (0.65 + f_len * 8.2)))
                L.catmull_tube(
                    body,
                    [f_p0, f_p1, f_p2],
                    [(0.023, 0.021), (0.020, 0.019), (0.017, 0.016)],
                    segs=7,
                    samples=2,
                    pal_fn="mm_ivory",
                    cap_start="mm_ivory",
                    cap_end="mm_ivory",
                )
                body.sphere(f_p2, 0.019, 0.017, 0.019, "mm_ivory", segs=7, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.04, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.38), (0.0, 0.30, 0.38)),
        ("Arm.L", "Body", (0.228, -0.01, 0.60), (0.345, -0.26, 0.67)),
        ("Arm.R", "Body", (-0.228, -0.01, 0.60), (-0.345, -0.26, 0.67)),
        ("Leg.L", "Root", (0.156, 0.0, hip_z), (0.176, -0.01, 0.02)),
        ("Leg.R", "Root", (-0.156, 0.0, hip_z), (-0.176, -0.01, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_goldeen_overhaul(spec: dict):
    """Graceful high-detail Gen-1 Goldeen: plump pearly-white teardrop goldfish torso with
    clean symmetric vermilion-orange dorsal/flank markings, sharp sculpted ivory unicorn horn,
    delicate coral-orange lip hint below Joe's chin, and lush billowing ruffled bridal-veil fins.
    """
    z_lift = 0.06
    head_c = (0.0, -0.22, 0.48 + z_lift)
    head_r = (0.152, 0.146, 0.132)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "coral_lip": "#f27852",
            "fin_coral": "#f2884b",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    def _veil_fin(
        root_pts,
        tip_pts,
        wave_hint: Vector,
        thick_root: float,
        thick_tip: float,
        pal_fn,
        pal_rim: str,
        rows: int = 7,
        sub: int = 3,
        wave_amp: float = 0.040,
        wave_cycles: float = 3.0,
        arch_up: float = 0.0,
    ):
        rp = core.catmull(root_pts, samples=sub)
        tp = core.catmull(tip_pts, samples=sub)
        cols = len(rp)
        grid = []
        for r in range(rows + 1):
            v = r / rows
            row = []
            for j in range(cols):
                u = j / max(1, cols - 1)
                p = rp[j].lerp(tp[j], v)
                across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
                along = tp[j] - rp[j]
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector(wave_hint)
                n.normalize()
                ripple = math.sin(u * math.pi * wave_cycles + v * 1.4) * wave_amp * (v ** 1.15)
                p = p + n * ripple + Vector((0.0, 0.0, arch_up * math.sin(math.pi * v)))
                row.append((p, n))
            grid.append(row)

        half_t = [0.5 * (thick_root + (thick_tip - thick_root) * (r / rows)) for r in range(rows + 1)]
        top = [[body.vert(p + n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        bot = [[body.vert(p - n * half_t[r]) for (p, n) in row] for r, row in enumerate(grid)]
        for r in range(rows):
            for j in range(cols - 1):
                p_col = pal_fn(r, j, cols)
                body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), p_col)
                body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), p_col)
        for j in range(cols - 1):
            body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
            body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_fn(0, j, cols))
        for r in range(rows):
            body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_fn(r, 0, cols))
            body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_fn(r, cols - 1, cols))

    # Sharp sculpted ivory forehead unicorn horn seated deeply inside skull + flush coral lip hint
    body.tag = "head"
    with L.mat_slot(body, "gloss"):
        h0 = Vector((0.0, head_c[1] - 0.012, head_c[2] + head_r[2] * 0.44))
        h1 = Vector((0.0, head_c[1] - 0.056, head_c[2] + head_r[2] + 0.068))
        h2 = Vector((0.0, head_c[1] - 0.104, head_c[2] + head_r[2] + 0.162))
        h3 = Vector((0.0, head_c[1] - 0.138, head_c[2] + head_r[2] + 0.232))
        L.catmull_tube(
            body,
            [h0, h1, h2, h3],
            [(0.042, 0.044), (0.028, 0.030), (0.015, 0.016), (0.004, 0.004)],
            segs=10,
            samples=2,
            pal_fn="horn",
            cap_start="horn",
            cap_end="horn",
        )
        body.sphere((0.0, head_c[1] - 0.032, head_c[2] + head_r[2] * 0.88), 0.038, 0.038, 0.030, "horn", segs=10, rings=5)
        # Delicate coral-orange lip hint tucked cleanly flush below Joe's chin (zero face clip)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.88), 0.025, 0.015, 0.012, "coral_lip", segs=8, rings=4)

    # Seamless plump teardrop pearly-white goldfish torso flowing smoothly from head cheeks to tail
    body.tag = "body"
    r_b = 0.256
    ctrl_fish = [
        (0.0, -0.17, 0.48 + z_lift),
        (0.0, -0.02, 0.460 + z_lift),
        (0.0, 0.15, 0.438 + z_lift),
        (0.0, 0.33, 0.425 + z_lift),
        (0.0, 0.41, 0.425 + z_lift),
    ]
    rads_fish = [
        (0.170, 0.158),
        (r_b, r_b * 1.04),
        (r_b * 0.80, r_b * 0.86),
        (0.088, 0.106),
        (0.050, 0.064),
    ]

    def koi_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        # Smooth continuous vermilion-orange dorsal saddle widening gracefully toward tail peduncle
        z_thresh = 0.30 - 0.55 * max(0.0, pos.y - 0.02)
        if nrm.z > z_thresh or pos.y >= 0.28:
            return "dark"
        return "main"

    L.catmull_tube(
        body,
        ctrl_fish,
        rads_fish,
        segs=24,
        samples=3,
        cap_start="main",
        cap_end="dark",
        pal_pos_fn=koi_pal,
        up_hint=Vector((0, 0, 1)),
    )

    def _dorsal_pal(r: int, _j: int, _cols: int) -> str:
        if r <= 1:
            return "dark"
        if r == 2:
            return "fin_coral"
        return "main"

    def _pectoral_pal(r: int, j: int, cols: int) -> str:
        if r == 0 or (r == 1 and j < cols // 2):
            return "dark"
        if r == 1 or (r == 2 and j < cols // 3):
            return "fin_coral"
        return "main"

    def _tail_pal(r: int, _j: int, _cols: int) -> str:
        if r <= 1:
            return "dark"
        if r == 2:
            return "fin_coral"
        return "main"

    # Regal flowing crest dorsal fin sweeping high and back
    body.tag = "body"
    d_root = [
        (0.0, -0.09, 0.62 + z_lift),
        (0.0, 0.02, 0.62 + z_lift),
        (0.0, 0.14, 0.58 + z_lift),
        (0.0, 0.25, 0.52 + z_lift),
    ]
    d_tip = [
        (0.0, -0.02, 0.96 + z_lift),
        (0.0, 0.14, 1.05 + z_lift),
        (0.0, 0.31, 0.96 + z_lift),
        (0.0, 0.43, 0.78 + z_lift),
    ]
    _veil_fin(
        d_root,
        d_tip,
        Vector((1.0, 0.0, 0.0)),
        0.028,
        0.008,
        _dorsal_pal,
        "main",
        rows=7,
        sub=3,
        wave_amp=0.042,
        wave_cycles=3.0,
    )

    # Billowing pectoral sleeve fins & cute pelvic fins
    for side, tag, leg_tag in ((1, "arm_l", "leg_l"), (-1, "arm_r", "leg_r")):
        body.tag = tag
        p_root = [
            (0.185 * side, -0.10, 0.45 + z_lift),
            (0.205 * side, -0.02, 0.42 + z_lift),
            (0.190 * side, 0.06, 0.38 + z_lift),
            (0.155 * side, 0.13, 0.35 + z_lift),
        ]
        p_tip = [
            (0.56 * side, 0.02, 0.34 + z_lift),
            (0.62 * side, 0.16, 0.26 + z_lift),
            (0.56 * side, 0.29, 0.19 + z_lift),
            (0.42 * side, 0.35, 0.16 + z_lift),
        ]
        _veil_fin(
            p_root,
            p_tip,
            Vector((0.0, 0.0, 1.0)),
            0.022,
            0.007,
            _pectoral_pal,
            "main",
            rows=7,
            sub=3,
            wave_amp=0.042,
            wave_cycles=3.0,
        )

        body.tag = leg_tag
        v_root = [
            (0.08 * side, 0.00, 0.26 + z_lift),
            (0.09 * side, 0.08, 0.25 + z_lift),
            (0.07 * side, 0.15, 0.25 + z_lift),
        ]
        v_tip = [
            (0.21 * side, 0.11, 0.08 + z_lift),
            (0.24 * side, 0.20, 0.06 + z_lift),
            (0.19 * side, 0.27, 0.08 + z_lift),
        ]
        _veil_fin(
            v_root,
            v_tip,
            Vector((0.0, 0.0, 1.0)),
            0.016,
            0.006,
            _tail_pal,
            "main",
            rows=4,
            sub=2,
            wave_amp=0.020,
            wave_cycles=2.0,
        )

    # Dramatic continuous double-lobed ruffled bridal-veil tail fin (one flowing 7-station double lobe per side)
    body.tag = "tail"
    for side in (1, -1):
        t_root = [
            (0.010 * side, 0.38, 0.48 + z_lift),
            (0.014 * side, 0.37, 0.46 + z_lift),
            (0.015 * side, 0.36, 0.44 + z_lift),
            (0.014 * side, 0.36, 0.42 + z_lift),
            (0.015 * side, 0.36, 0.40 + z_lift),
            (0.014 * side, 0.37, 0.38 + z_lift),
            (0.010 * side, 0.38, 0.36 + z_lift),
        ]
        t_tip = [
            (0.14 * side, 0.64, 0.90 + z_lift),
            (0.26 * side, 0.78, 0.80 + z_lift),
            (0.28 * side, 0.86, 0.62 + z_lift),
            (0.18 * side, 0.78, 0.43 + z_lift),
            (0.30 * side, 0.88, 0.28 + z_lift),
            (0.28 * side, 0.82, 0.14 + z_lift),
            (0.16 * side, 0.66, 0.08 + z_lift),
        ]
        _veil_fin(
            t_root,
            t_tip,
            Vector((side, 0.0, 0.0)),
            0.024,
            0.007,
            _tail_pal,
            "main",
            rows=8,
            sub=3,
            wave_amp=0.052,
            wave_cycles=3.4,
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14 + z_lift), (0.0, 0.02, 0.44 + z_lift)),
        ("Body", "Root", (0.0, 0.02, 0.44 + z_lift), (0.0, -0.16, 0.47 + z_lift)),
        ("Head", "Body", (0.0, -0.16, 0.47 + z_lift), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.425 + z_lift), (0.0, 0.74, 0.44 + z_lift)),
        ("Arm.L", "Body", (r_b * 0.80, -0.04, 0.42 + z_lift), (r_b + 0.28, 0.12, 0.28 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.04, 0.42 + z_lift), (-r_b - 0.28, 0.12, 0.28 + z_lift)),
        ("Leg.L", "Root", (0.10, 0.04, 0.25 + z_lift), (0.16, 0.14, 0.08 + z_lift)),
        ("Leg.R", "Root", (-0.10, 0.04, 0.25 + z_lift), (-0.16, 0.14, 0.08 + z_lift)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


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
