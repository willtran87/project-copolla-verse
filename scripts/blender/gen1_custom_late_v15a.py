"""Copollamon v15 reference-fidelity overrides for 5 late-dex species:
grimerjoe, mukjoe, drowzeejoe, hypnojoe, lickitungjoe.
"""

from __future__ import annotations

import math
from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


def build_sludge_v15a(spec: dict):
    """Build grimerjoe or mukjoe with molten oozing sludge silhouettes, wide pooled skirts,
    thick organic dripping arms seated in deep shoulder swells, overhanging brow ridges,
    and strict L/R symmetry in X.
    """
    is_muk = spec["id"] == "mukjoe"
    r = 0.37 if is_muk else 0.24
    fc = (0.0, -0.170 if is_muk else -0.138, 0.54 if is_muk else 0.42)
    fr = (r * 0.92, r * 0.82, r * 0.76) if is_muk else (r * 0.90, r * 0.80, r * 0.78)

    pal_extra = {"deep": "#3a2154"} if is_muk else {"deep": "#58397a"}
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.72) if is_muk else (0.78, 0.76),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.017,
    )
    body.tag = "body"
    segs = 28

    # Strictly L/R symmetric in X (cos(even*th) and sin(odd*th) are invariant under th -> pi - th)
    def sym_wave(th: float, k: float = 1.0) -> float:
        return (
            0.46 * math.sin(3.0 * th)
            + 0.32 * math.cos(4.0 * th) * (0.85 + 0.15 * k)
            + 0.22 * math.sin(5.0 * th)
            + 0.14 * math.cos(6.0 * th)
        )

    def wring(z: float, cy: float, rx: float, ry: float, amp: float, k: float = 1.0, front_damp: float = 1.0, dz: float = 0.0):
        pts = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            fd = 1.0 - (1.0 - front_damp) * max(0.0, -math.sin(th)) ** 2
            w = 1.0 + amp * fd * sym_wave(th, k)
            z_off = dz * math.sin(5.0 * th) if dz != 0.0 else 0.0
            pts.append(Vector((math.cos(th) * rx * w, cy + math.sin(th) * ry * w, max(0.0, z + z_off))))
        return pts

    with L.mat_slot(body, "gloss"):
        # Wide rippled pooled base skirt grounded cleanly at z=0.0
        pud = [
            wring(0.0, 0.04, r * 2.82, r * 2.60, 0.24, 0.4),
            wring(0.026, 0.04, r * 2.74, r * 2.52, 0.22, 0.6),
            wring(0.068, 0.035, r * 2.26, r * 2.08, 0.18, 0.8),
        ]
        body.loft(
            pud,
            lambda k, i: (lambda s: "deep" if (k == 0 or s % 7 == 0) else ("dark" if k == 1 and s % 4 == 0 else "main"))(min(i, segs - 1 - i)),
            cap_start="deep",
            cap_end="main",
        )

        # Rising molten sludge body: wide flaring ooze skirt -> slumped shoulders -> hunched crown
        keys = [
            (0.045, 0.035, r * 2.16, r * 1.94, 0.20, 0.8, 0.8, 0.012),
            (0.155, 0.025, r * 1.80, r * 1.60, 0.14, 1.0, 0.6, 0.014),
            (0.285, 0.010, r * 1.48, r * 1.28, 0.09, 1.2, 0.35, 0.0),
            (fc[2] - fr[2] * 0.38, fc[1] + 0.045, fr[0] * 1.32, fr[1] * 1.04, 0.05, 1.3, 0.0, 0.0),
            (fc[2] + fr[2] * 0.30, fc[1] + 0.055, fr[0] * 1.34, fr[1] * 1.05, 0.05, 1.5, 0.0, 0.0),
            (fc[2] + fr[2] * 0.78, fc[1] + 0.105, fr[0] * 1.15, fr[1] * 1.10, 0.05, 1.7, 0.0, 0.0),
            (fc[2] + fr[2] * 1.10, fc[1] + 0.185, fr[0] * 0.82, fr[1] * 0.90, 0.05, 1.9, 0.0, 0.0),
            (fc[2] + fr[2] * 1.28, fc[1] + 0.250, fr[0] * 0.42, fr[1] * 0.48, 0.04, 2.0, 0.0, 0.0),
        ]
        body_rings = [wring(z, cy, rx, ry, amp, k, front_damp=fd, dz=dz) for z, cy, rx, ry, amp, k, fd, dz in keys]
        body.loft(
            body_rings,
            lambda k, i: (lambda s: "deep" if (k <= 1 and s % 4 == 0) else ("dark" if k == 2 and s % 3 == 0 else "main"))(min(i, segs - 1 - i)),
            cap_start="main",
            cap_end="main",
        )

        # Symmetric organic molten ooze skirt folds fused along the lower perimeter (no spiky cones)
        for side in (1, -1):
            for ang_off, rr_mul, sz_mul, pal_k in (
                (0.24, 1.85, 0.58, "main"),
                (0.70, 1.95, 0.64, "dark"),
                (1.18, 1.88, 0.60, "main"),
                (1.65, 1.78, 0.56, "deep"),
            ):
                th = -math.pi / 2 + side * ang_off
                rr = r * rr_mul
                lx = math.cos(th) * rr
                ly = 0.02 + math.sin(th) * rr * 0.90
                body.sphere((lx, ly, 0.075), r * sz_mul, r * sz_mul * 0.95, 0.075 if is_muk else 0.058, pal_k, segs=8, rings=5)
                # Rounded melting puddle lip extending outward flush on ground
                body.sphere((lx * 1.18, ly * 1.14, 0.026), r * sz_mul * 0.55, r * sz_mul * 0.52, 0.026, "deep" if pal_k == "dark" else "main", segs=7, rings=4)

        # Sculpted overhanging sludge brow ridges framing Joe's face (clear of face window)
        brow_z = fc[2] + fr[2] * 0.72
        brow_y = fc[1] + fr[1] * 0.05
        L.catmull_tube(
            body,
            [
                (-fr[0] * 0.96, brow_y + 0.05, brow_z - 0.03),
                (-fr[0] * 0.52, brow_y - 0.03, brow_z + 0.04),
                (0.0, brow_y - 0.05, brow_z + 0.06),
                (fr[0] * 0.52, brow_y - 0.03, brow_z + 0.04),
                (fr[0] * 0.96, brow_y + 0.05, brow_z - 0.03),
            ],
            [(r * 0.24, r * 0.18), (r * 0.28, r * 0.20), (r * 0.24, r * 0.18), (r * 0.28, r * 0.20), (r * 0.24, r * 0.18)],
            segs=8,
            samples=2,
            pal_fn="dark" if is_muk else "main",
            cap_start="main",
            cap_end="main",
        )

        # Bigger maw/chin sludge ridge below Joe's face (especially bold on Muk)
        maw_z = fc[2] - fr[2] * 0.92
        maw_y = fc[1] - fr[1] * 0.10
        maw_thick = r * (0.34 if is_muk else 0.26)
        L.catmull_tube(
            body,
            [
                (-fr[0] * 1.02, maw_y + 0.08, maw_z + 0.04),
                (-fr[0] * 0.54, maw_y - 0.04, maw_z - 0.02),
                (0.0, maw_y - 0.07, maw_z - 0.04),
                (fr[0] * 0.54, maw_y - 0.04, maw_z - 0.02),
                (fr[0] * 1.02, maw_y + 0.08, maw_z + 0.04),
            ],
            [(maw_thick * 0.85, maw_thick * 0.72), (maw_thick, maw_thick * 0.82), (maw_thick * 1.08, maw_thick * 0.88), (maw_thick, maw_thick * 0.82), (maw_thick * 0.85, maw_thick * 0.72)],
            segs=8,
            samples=2,
            pal_fn="deep" if is_muk else "dark",
            cap_start="main",
            cap_end="main",
        )

        # Symmetric slumped shoulder swells (body-tagged sockets) + symmetric back lumps
        arm_r = 0.148 if is_muk else 0.102
        for side in (1, -1):
            sh_sock = (side * (fr[0] * 1.18), fc[1] + 0.05, fc[2] - 0.03)
            body.sphere(sh_sock, arm_r * 1.65, arm_r * 1.55, arm_r * 1.45, "main", segs=10, rings=6)
            body.sphere((side * (fr[0] * 1.38 + 0.04), fc[1] + 0.12, fc[2] - 0.15), r * 0.52, r * 0.48, r * 0.42, "deep" if is_muk else "dark", segs=9, rings=5)
            # Symmetric back/crown sludge bulges deeply seated in torso
            body.sphere((side * r * 0.42, fc[1] + r * 0.92, fc[2] + fr[2] * 0.40), r * 0.58, r * 0.54, r * 0.46, "hi", segs=9, rings=5)
            body.sphere((side * r * 0.30, fc[1] + r * 1.18, fc[2] - fr[2] * 0.28), r * 0.66, r * 0.60, r * 0.50, "deep" if is_muk else "dark", segs=9, rings=5)
        body.sphere((0.0, fc[1] + r * 0.78, fc[2] + fr[2] * 0.96), r * 0.48, r * 0.46, r * 0.36, "hi", segs=9, rings=5)

        # Thick organic dripping sludge arms seated inside the body-tagged shoulder sockets
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sh = (side * (fr[0] * 1.16), fc[1] + 0.05, fc[2] - 0.03)
            el = (side * (fr[0] * 1.54 + 0.10), fc[1] - 0.15, fc[2] - 0.08)
            wr = (side * (fr[0] * 1.52 + 0.18), fc[1] - (0.44 if is_muk else 0.29), fc[2] - (0.16 if is_muk else 0.12))
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(arm_r * 1.24, arm_r * 1.12), (arm_r * 1.04, arm_r * 0.94), (arm_r * 0.98, arm_r * 0.80)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, arm_r * 1.14, arm_r * 1.06, arm_r * 0.98, "hi", segs=9, rings=5)
            # Broad melting palm + 3 chunky tapered ooze claws
            palm = (wr[0], wr[1] - arm_r * 0.45, wr[2] - 0.01)
            body.sphere(palm, arm_r * 1.18, arm_r * 1.06, arm_r * 0.72, "main", segs=9, rings=5)
            for f_i, (fx_off, fy_mul, fz_off) in enumerate(((-0.78, 1.35, -0.015), (0.0, 1.55, -0.025), (0.78, 1.35, -0.015))):
                f_base = (palm[0] + fx_off * arm_r * 0.72, palm[1] - arm_r * 0.45, palm[2] + fz_off)
                f_tip = (palm[0] + fx_off * arm_r * 0.92, palm[1] - arm_r * fy_mul, palm[2] + fz_off - 0.022)
                L.catmull_tube(
                    body,
                    [f_base, f_tip],
                    [(arm_r * 0.36, arm_r * 0.30), (arm_r * 0.22, arm_r * 0.18)],
                    segs=7,
                    samples=2,
                    pal_fn="deep" if (is_muk and f_i == 1) else ("dark" if f_i == 1 else "main"),
                    cap_start="main",
                    cap_end="dark",
                )
            # Organic rounded ooze drip bulges under elbow & wrist (replacing stiff icicle cones)
            L.catmull_tube(
                body,
                [(el[0], el[1], el[2] - arm_r * 0.45), (el[0], el[1] - 0.01, el[2] - arm_r * 1.25)],
                [(arm_r * 0.44, arm_r * 0.40), (arm_r * 0.24, arm_r * 0.24)],
                segs=7,
                samples=2,
                pal_fn="dark",
                cap_start="main",
                cap_end="dark",
            )
            body.sphere((el[0], el[1] - 0.01, el[2] - arm_r * 1.30), arm_r * 0.28, arm_r * 0.28, arm_r * 0.32, "deep" if is_muk else "dark", segs=7, rings=4)

    arm_reach = 0.30 if is_muk else 0.20
    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, fc[1], fc[2] + 0.16)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (fr[0] * 1.16, fc[1] + 0.05, fc[2] - 0.03), (fr[0] * 1.30 + 0.20, fc[1] - arm_reach, 0.10)),
        ("Arm.R", "Body", (-fr[0] * 1.16, fc[1] + 0.05, fc[2] - 0.03), (-fr[0] * 1.30 - 0.20, fc[1] - arm_reach, 0.10)),
        ("Leg.L", "Root", (r * 0.72, 0.0, 0.14), (r * 0.72, 0.0, 0.02)),
        ("Leg.R", "Root", (-r * 0.72, 0.0, 0.14), (-r * 0.72, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


def build_drowzee_family_v15a(spec: dict):
    """Build drowzeejoe (taller pear-shaped tapir, crisp symmetric wavy waist, curved trunk,
    forward-reaching hypnotic arms) or hypnojoe (fuller athletic silhouette, lush multi-tuft
    white fur ruff, longer curved nose, tall pointed ears, dynamic pendulum arm).
    """
    is_hypno = spec["id"] == "hypnojoe"
    head_c = (0.0, -0.09, 0.99 if is_hypno else 0.85)
    head_r = (0.158, 0.148, 0.136) if is_hypno else (0.162, 0.154, 0.136)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"silver": "#e2e8f0", "fur_ruff": "#f8fafc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    hip_z = 0.36 if is_hypno else 0.25
    top_z = 0.82 if is_hypno else 0.71
    r_b = 0.235 if is_hypno else 0.300

    if is_hypno:
        wr_l = Vector((r_b + 0.18, -0.36, top_z + 0.04))
        pend_top_tup = (wr_l.x, wr_l.y - 0.015, wr_l.z - 0.015)
        L._register_fx("orb", "Arm.L", pend_top_tup, (pend_top_tup[0], pend_top_tup[1] - 0.01, pend_top_tup[2] - 0.36))

    body.tag = "head"
    if is_hypno:
        # Tall pointed triangular ears with dark brown inner ear faces (deeply rooted inside cranium)
        for side in (1, -1):
            eb = (0.068 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.32)
            et = (0.245 * side, head_c[1] + 0.078, head_c[2] + head_r[2] * 0.62 + 0.265)
            body.cone(eb, et, (0.074, 0.046), "main", segs=6)
            body.cone(
                (0.074 * side, head_c[1] - 0.002, head_c[2] + head_r[2] * 0.36),
                (0.228 * side, head_c[1] + 0.055, head_c[2] + head_r[2] * 0.62 + 0.22),
                (0.044, 0.022),
                "dark",
                segs=5,
            )
        # Longer curved tapir nose projecting cleanly above the white fur ruff
        L.catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.68),
                (0.0, head_c[1] - head_r[1] * 1.52, head_c[2] - head_r[2] * 0.72),
                (0.0, head_c[1] - head_r[1] * 2.08, head_c[2] - head_r[2] * 0.96),
                (0.0, head_c[1] - head_r[1] * 2.24, head_c[2] - head_r[2] * 1.24),
            ],
            [(0.046, 0.040), (0.036, 0.032), (0.024, 0.022), (0.014, 0.014)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
    else:
        # Rounded-triangular tapir ears with dark inner ear (deeply rooted inside cranium)
        for side in (1, -1):
            eb = (0.072 * side, head_c[1] + 0.022, head_c[2] + head_r[2] * 0.32)
            et = (0.195 * side, head_c[1] + 0.058, head_c[2] + head_r[2] * 0.62 + 0.092)
            body.cone(eb, et, (0.066, 0.042), "main", segs=6)
            body.cone(
                (0.078 * side, head_c[1] + 0.004, head_c[2] + head_r[2] * 0.36),
                (0.184 * side, head_c[1] + 0.038, head_c[2] + head_r[2] * 0.62 + 0.072),
                (0.040, 0.022),
                "dark",
                segs=5,
            )
        # Prominent curved yellow tapir trunk below Joe's chin (clear of face window)
        t_pts = [
            (0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.90),
            (0.0, head_c[1] - head_r[1] * 1.62, head_c[2] - head_r[2] * 0.92),
            (0.0, head_c[1] - head_r[1] * 2.24, head_c[2] - head_r[2] * 1.14),
            (0.0, head_c[1] - head_r[1] * 2.16, head_c[2] - head_r[2] * 1.56),
        ]
        L.catmull_tube(
            body,
            t_pts,
            [(0.074, 0.062), (0.070, 0.058), (0.058, 0.050), (0.046, 0.042)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    # Torso loft: fuller athletic Hypno OR taller heavier pear-shaped tapir Drowzee
    body.tag = "body"
    segs = 24
    if is_hypno:
        t_sec = core.Sec(
            [
                (hip_z - 0.04, 0.02, r_b * 0.88, r_b * 0.82, r_b * 0.88),
                (hip_z + 0.14, 0.01, r_b * 0.88, r_b * 0.84, r_b * 0.86),
                (hip_z + 0.28, -0.01, r_b * 1.10, r_b * 0.94, r_b * 0.96),
                (hip_z + 0.38, -0.03, r_b * 1.02, r_b * 0.88, r_b * 0.90),
                (top_z, -0.06, 0.132, 0.116, 0.124),
            ],
            pf=0.92,
            pb=1.0,
        )
    else:
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.04, r_b * 0.78, r_b * 0.76, r_b * 0.80),
                (hip_z + 0.06, 0.03, r_b * 1.12, r_b * 1.06, r_b * 1.12),
                (hip_z + 0.19, 0.01, r_b * 1.08, r_b * 1.02, r_b * 1.06),
                (hip_z + 0.32, -0.02, r_b * 0.94, r_b * 0.88, r_b * 0.92),
                (hip_z + 0.40, -0.04, r_b * 0.76, r_b * 0.72, r_b * 0.76),
                (top_z, -0.07, 0.134, 0.122, 0.130),
            ],
            pf=0.92,
            pb=1.0,
        )
    rings = [t_sec.ring(z, segs) for z in t_sec.z]
    if not is_hypno:
        # Strictly L/R symmetric jagged wavy yellow-to-brown waist transition (cos(6*th) is symmetric)
        for i, v in enumerate(rings[2]):
            th = 2.0 * math.pi * i / segs
            v.z += 0.042 * math.cos(6.0 * th)
        for i, v in enumerate(rings[3]):
            th = 2.0 * math.pi * i / segs
            v.z += 0.024 * math.cos(6.0 * th)
    body.loft(
        rings,
        lambda k, _i: ("dark" if (not is_hypno and k <= 2) else "main"),
        cap_start="dark" if not is_hypno else "main",
        cap_end="main",
    )
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.116, 0.100, head_c, (1, 1, 1), "main", head_r=head_r)

    if is_hypno:
        # Lush thick multi-tuft jagged white fur neck ruff (3 layered rings)
        L.fluffy_collar(body, (0.0, -0.05, top_z + 0.015), 0.145, 0.135, "hi", "hi", plumes=20, plume_len=0.140, flare=1.12, droop=-0.035)
        L.fluffy_collar(body, (0.0, -0.05, top_z - 0.025), 0.170, 0.158, "hi", "hi", plumes=24, plume_len=0.175, flare=1.22, droop=-0.068)
        L.fluffy_collar(body, (0.0, -0.05, top_z - 0.075), 0.185, 0.170, "hi", "hi", plumes=20, plume_len=0.145, flare=1.10, droop=-0.105)

    # Arms solidly seated in body-tagged yellow deltoid shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_pt = (r_b * 0.82 * side, -0.02, top_z - 0.095)
        body.sphere(sh_pt, 0.090, 0.086, 0.086, "main", segs=9, rings=5)

        body.tag = tag
        sh = Vector(sh_pt)
        if is_hypno:
            el = Vector(((r_b + 0.16) * side, -0.14 if side == 1 else -0.10, top_z - 0.08 if side == 1 else top_z - 0.06))
            wr = wr_l if side == 1 else Vector((-(r_b + 0.14), -0.26, top_z + 0.12))
            rads = [(0.064, 0.060), (0.054, 0.050), (0.044, 0.042)]
        else:
            # Strictly L/R symmetric forward-reaching hypnotic pose for Drowzee
            el = Vector(((r_b + 0.10) * side, -0.16, top_z - 0.06))
            wr = Vector(((r_b + 0.12) * side, -0.34, top_z + 0.06))
            rads = [(0.072, 0.066), (0.062, 0.056), (0.048, 0.044)]
        body.sphere(sh, rads[0][0] * 1.12, rads[0][1] * 1.10, rads[0][1] * 1.10, "main", segs=8, rings=5)
        L.catmull_tube(body, [sh, el, wr], rads, segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.048, "main", "main", fingers=3)

    if is_hypno:
        # Crisp chain & swinging metallic silver ring attached solidly to Arm.L hand
        body.tag = "fx_a"
        with L.mat_slot(body, "metal"):
            pend_top = Vector(pend_top_tup)
            pend_ring = pend_top + Vector((0.015, -0.015, -0.31))
            ring_top = pend_ring + Vector((0.0, 0.0, 0.102))
            # Solid clasp at hand + segmented chain links
            body.sphere(pend_top, 0.016, 0.016, 0.016, "silver", segs=6, rings=4)
            n_links = 7
            for li in range(n_links):
                t0 = li / n_links
                t1 = (li + 1) / n_links
                p0 = pend_top.lerp(ring_top, t0)
                p1 = pend_top.lerp(ring_top, t1)
                body.limb([(p0, 0.011, 0.011), (p1, 0.008, 0.008)], "silver", segs=6)
                body.sphere(p1, 0.013, 0.013, 0.015, "silver", segs=6, rings=4)

            r_out = 0.102
            r_in = 0.058
            fwd_n = Vector((0.36, -0.93, 0.0)).normalized()
            side_n = Vector((0.93, 0.36, 0.0)).normalized()
            up_n = Vector((0.0, 0.0, 1.0))
            t_ring = []
            for th_i in range(4):
                a_t = 2.0 * math.pi * th_i / 4.0
                r_mid = 0.5 * (r_out + r_in)
                dr = 0.5 * (r_out - r_in)
                dz = 0.020
                t_ring.append((r_mid + dr * math.cos(a_t), dz * math.sin(a_t)))
            ring_verts = []
            for seg_i in range(16):
                phi = 2.0 * math.pi * seg_i / 16.0
                rad_dir = side_n * math.cos(phi) + up_n * math.sin(phi)
                ring_verts.append([pend_ring + rad_dir * rr + fwd_n * yy for rr, yy in t_ring])
            vr_p = [[body.vert(p) for p in ring] for ring in ring_verts]
            for seg_i in range(16):
                seg_j = (seg_i + 1) % 16
                for k_i in range(4):
                    k_j = (k_i + 1) % 4
                    body.face((vr_p[seg_i][k_i], vr_p[seg_j][k_i], vr_p[seg_j][k_j], vr_p[seg_i][k_j]), "silver")

    # Sturdy legs seated in body-tagged hip sockets
    hip_x = 0.175 if is_hypno else 0.170
    leg_col = "main" if is_hypno else "dark"
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((hip_x * 0.90 * side, 0.015, hip_z), 0.092, 0.094, 0.088, leg_col, segs=8, rings=5)
        L.biped_leg(
            body,
            side,
            tag,
            hip_x,
            hip_z,
            0.084 if is_hypno else 0.080,
            0.058 if is_hypno else 0.058,
            leg_col,
            leg_col,
            claw_count=3 if is_hypno else 2,
            pal_claw="hi" if is_hypno else "main",
            foot_size=(0.132, 0.178, 0.058),
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.34, hip_z + 0.08)),
        ("Arm.L", "Body", (r_b * 0.82, -0.02, top_z - 0.095), (r_b + 0.16, -0.34, top_z + 0.04)),
        ("Arm.R", "Body", (-r_b * 0.82, -0.02, top_z - 0.095), (-(r_b + 0.13), -0.26 if is_hypno else -0.34, top_z + 0.10 if is_hypno else top_z + 0.04)),
        ("Leg.L", "Root", (hip_x, 0.0, hip_z), (hip_x, -0.04, 0.02)),
        ("Leg.R", "Root", (-hip_x, 0.0, hip_z), (-hip_x, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_v15a(spec: dict):
    """Build lickitungjoe with rotund plush pink lizard body, massive thick curved glossy
    pink tongue rolling forward & down below Joe's chin, crisp symmetric cream crescent
    belly stripes, plump seated arms & feet, and thick tapered striped tail.
    """
    head_c = (0.0, -0.08, 0.68)
    head_r = (0.178, 0.166, 0.142)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"tongue": "#eb5e88"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "body"
    hip_z, top_z = 0.21, 0.57
    segs = 20
    lk_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.265, 0.245, 0.265),
            (hip_z + 0.04, 0.015, 0.315, 0.295, 0.305),
            (hip_z + 0.12, 0.005, 0.335, 0.312, 0.318),
            (hip_z + 0.20, 0.000, 0.328, 0.305, 0.310),
            (hip_z + 0.27, -0.008, 0.295, 0.275, 0.285),
            (hip_z + 0.33, -0.025, 0.240, 0.225, 0.235),
            (top_z, -0.06, 0.155, 0.142, 0.152),
        ],
        pf=0.92,
        pb=1.0,
    )
    lk_rings = [lk_sec.ring(z, segs) for z in lk_sec.z]

    # Symmetric front indices for segs=20 (0 is center front -Y; (i, 20-i) are exact L/R pairs)
    front_crescent = {0, 1, 2, 3, 17, 18, 19}
    front_mid = {0, 1, 2, 18, 19}
    for k_r in (1, 2, 3, 4, 5):
        for i, v in enumerate(lk_rings[k_r]):
            if i == 0:
                v.z -= 0.034
            elif i in (1, 19):
                v.z -= 0.022
            elif i in (2, 18):
                v.z -= 0.006

    body.loft(
        lk_rings,
        lambda k, i: "hi" if ((k in (1, 3, 5) and i in front_crescent) or (k == 0 and i in front_mid)) else "main",
        cap_start="main",
        cap_end="main",
    )
    L.neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.140, 0.128, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Massive thick curved glossy pink tongue rolling dramatically forward & down below Joe's chin
    with L.mat_slot(body, "gloss"):
        body.tag = "head"
        t_pal = "tongue" if "tongue" in pal else "dark"
        L.catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.74),
                (0.0, head_c[1] - 0.25, head_c[2] - 0.16),
                (0.0, head_c[1] - 0.34, 0.39),
                (0.0, head_c[1] - 0.38, 0.24),
                (0.0, head_c[1] - 0.42, 0.14),
            ],
            [(0.095, 0.044), (0.142, 0.052), (0.158, 0.054), (0.146, 0.050), (0.112, 0.042)],
            segs=12,
            samples=3,
            pal_fn=t_pal,
            cap_start=t_pal,
            cap_end=t_pal,
        )
        body.sphere((0.0, head_c[1] - 0.43, 0.135), 0.112, 0.068, 0.046, t_pal, segs=10, rings=5)

    # Plump arms seated solidly in body-tagged pink shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.275 * side, -0.02, 0.44))
        body.sphere(sh, 0.082, 0.080, 0.076, "main", segs=8, rings=5)

        body.tag = tag
        el = Vector((0.375 * side, -0.09, 0.38))
        wr = Vector((0.345 * side, -0.18, 0.32))
        body.sphere(sh, 0.070, 0.068, 0.064, "main", segs=8, rings=5)
        L.catmull_tube(body, [sh, el, wr], [(0.066, 0.062), (0.056, 0.054), (0.046, 0.044)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.044, "main", "horn", fingers=3)

    # Plump legs seated in body-tagged pink hip sockets
    hip_x = 0.180
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((hip_x * 0.90 * side, 0.015, hip_z), 0.088, 0.090, 0.084, "main", segs=8, rings=5)
        L.biped_leg(body, side, tag, hip_x, hip_z, 0.080, 0.058, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.130, 0.172, 0.058))

    # Thick tapered striped lizard tail
    body.tag = "tail"
    L.catmull_tube(
        body,
        [(0.0, 0.21, 0.22), (0.0, 0.48, 0.27), (0.0, 0.72, 0.42), (0.0, 0.80, 0.56)],
        [(0.172, 0.156), (0.132, 0.120), (0.078, 0.072), (0.036, 0.034)],
        segs=10,
        samples=2,
        pal_fn=lambda k, _i: "hi" if k in (2, 4) else "main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.21, 0.22), (0.0, 0.76, 0.48)),
        ("Arm.L", "Body", (0.275, -0.02, 0.44), (0.345, -0.18, 0.32)),
        ("Arm.R", "Body", (-0.275, -0.02, 0.44), (-0.345, -0.18, 0.32)),
        ("Leg.L", "Root", (hip_x, 0.0, hip_z), (hip_x, -0.04, 0.02)),
        ("Leg.R", "Root", (-hip_x, 0.0, hip_z), (-hip_x, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.18, 0.60))


V15A_BUILDERS = {
    "grimerjoe": build_sludge_v15a,
    "mukjoe": build_sludge_v15a,
    "drowzeejoe": build_drowzee_family_v15a,
    "hypnojoe": build_drowzee_family_v15a,
    "lickitungjoe": build_lickitung_v15a,
}
