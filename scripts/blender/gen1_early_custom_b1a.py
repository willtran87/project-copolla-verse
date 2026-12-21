"""v6 dedicated high-detail low-poly Gen-1 builders, slice b1a (early dex).

ivysaurjoe, charmeleonjoe, caterpiejoe, metapodjoe, butterfreejoe, kakunajoe, raticatejoe.

Each builder uses the shared late-dex framework (`setup_late_creature` / `finish_late_creature`) so it gets
Joe's face (facing -Y), the standard 8/10-bone rig and 4 NLA clips (Idle/Walk/Attack/Hit) + GLB/preview export.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_early_custom_b2a import leaf_tube  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    _register_fx,
    arched_paw,
    biped_leg,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    layered_flame,
    mat_slot,
    neck_bridge,
    quad_leg,
    setup_late_creature,
)

V = Vector


# --------------------------------------------------------------------------------------
# Shared sculpting kit
# --------------------------------------------------------------------------------------
def _frame(tan: Vector, ventral) -> tuple[Vector, Vector]:
    """Return (d, lat): d = unit 'ventral' direction perpendicular to tan, lat = unit lateral (+X side)."""
    t = Vector(tan)
    t.normalize()
    v = Vector(ventral)
    d = v - t * v.dot(t)
    if d.length < 1e-4:
        d = Vector((0.0, -1.0, 0.0)) - t * Vector((0.0, -1.0, 0.0)).dot(t)
        if d.length < 1e-4:
            d = Vector((0.0, 0.0, -1.0)) - t * Vector((0.0, 0.0, -1.0)).dot(t)
    d.normalize()
    lat = t.cross(d)
    lat.normalize()
    if lat.x < 0:
        lat = -lat
    return d, lat


def tube(
    part: core.Part,
    ctrl,
    radii,
    segs: int = 8,
    samples: int = 3,
    ventral=(0.0, -1.0, 0.0),
    pal="main",
    cs=None,
    ce=None,
    shape=None,
    tag_fn=None,
    smooth: bool = True,
):
    """Skinned tube along a catmull path. Ring index 0 is the ventral (belly) side, +1.. toward +X.

    radii: list of float | (r_lateral, r_ventral_dorsal). pal: name | fn(t_frac, i) -> name.
    shape: optional list of (lat_factor, vent_factor) polygon replacing the ellipse.
    Returns list of stations (center, d, lat, rx, ry, tan).
    """
    pts = core.catmull([V(p) for p in ctrl], samples=samples) if smooth else [V(p) for p in ctrl]
    rr = core.catmull(
        [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii], samples=samples
    ) if smooth else [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii]
    m = len(pts)
    n = len(shape) if shape is not None else segs
    stations = []
    rings = []
    for i, (p, r) in enumerate(zip(pts, rr)):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        if tan.length < 1e-6:
            tan = Vector((0.0, 0.0, 1.0))
        d, lat = _frame(tan, ventral)
        rx, ry = max(1e-3, r.x), max(1e-3, r.y)
        if shape is None:
            ring = [p + d * (ry * math.cos(2 * math.pi * k / n)) + lat * (rx * math.sin(2 * math.pi * k / n)) for k in range(n)]
        else:
            ring = [p + lat * (rx * a) + d * (ry * b) for a, b in shape]
        stations.append((p, d, lat, rx, ry, tan.normalized()))
        rings.append(ring)

    prev_tag = part.tag
    vr = []
    for i, ring in enumerate(rings):
        if tag_fn is not None:
            part.tag = tag_fn(i / max(1, m - 1))
        vr.append([part.vert(q) for q in ring])
    part.tag = prev_tag
    for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
        frac = (k + 0.5) / max(1, m - 1)
        for i in range(n):
            j = (i + 1) % n
            nm = pal(frac, i) if callable(pal) else pal
            part.face((a[i], a[j], b[j], b[i]), nm)
    if cs:
        part.face(vr[0][::-1], cs)
    if ce:
        part.face(vr[-1], ce)
    return stations


def blob(part: core.Part, c, rx, ry, rz, pal="main", segs: int = 10, rings: int = 6, pal_fn=None):
    """Lat-long ellipsoid with pole fans; ring column 0 faces -Y. pal_fn(k, i, rings, segs) -> name."""
    cx, cy, cz = c
    rs = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        rs.append(core.ellipse_ring(cx, cy, cz + rz * math.sin(phi), max(1e-3, rx * math.cos(phi)), max(1e-3, ry * math.cos(phi)), segs))
    vr = [[part.vert(p) for p in ring] for ring in rs]
    for k in range(len(vr) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            nm = pal_fn(k, i, rings, segs) if pal_fn else pal
            part.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
    bot = part.vert(V((cx, cy, cz - rz)))
    top = part.vert(V((cx, cy, cz + rz)))
    for i in range(segs):
        j = (i + 1) % segs
        part.face((bot, vr[0][j], vr[0][i]), pal_fn(0, i, rings, segs) if pal_fn else pal)
        part.face((vr[-1][i], vr[-1][j], top), pal_fn(len(vr) - 2, i, rings, segs) if pal_fn else pal)


def leaf_blade(
    part: core.Part,
    ctrl,
    wmax: float,
    th: float,
    pal_top: str,
    pal_bot: str,
    pal_rib: str | None = None,
    teeth: bool = True,
    samples: int = 4,
    up=(0.0, 0.0, 1.0),
):
    """Flat midrib leaf (hex cross-section) with saw-tooth edge; width lies in the plane perpendicular to `up`."""
    pts = core.catmull([V(p) for p in ctrl], samples=samples)
    m = len(pts)
    upv = V(up)
    rib = pal_rib or pal_top
    rings = []
    for i, p in enumerate(pts):
        t = i / (m - 1)
        tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
        lat = upv.cross(tan)
        if lat.length < 1e-4:
            lat = V((0.0, 1.0, 0.0))
        lat.normalize()
        nrm = tan.cross(lat).normalized()
        prof = math.sin(math.pi * min(1.0, t ** 0.72)) ** 0.75
        w = max(0.004, wmax * prof)
        if teeth and 0.10 < t < 0.97 and i % 2 == 1:
            w *= 0.58
        h = th * (0.35 + 0.65 * prof)
        rings.append(
            [
                p + lat * w,
                p + lat * (w * 0.38) + nrm * (h * 0.85),
                p + nrm * (h * 1.5),
                p - lat * (w * 0.38) + nrm * (h * 0.85),
                p - lat * w,
                p - nrm * (h * 0.7),
            ]
        )

    def _pal(k, i):
        if i in (1, 2):
            return rib
        if i in (0, 3):
            return pal_top
        return pal_bot

    part.loft(rings, _pal, cap_start=pal_bot, cap_end=pal_top)


def whisker(part: core.Part, a, b, r: float, pal: str):
    part.limb([(V(a), r), (V((V(a) + V(b)) * 0.5), r * 0.7), (V(b), r * 0.25)], pal, segs=3, cap_start=pal)


def _joe_bones_biped(hip, top, head_c, head_r, tail_a, tail_b, arm_l, arm_r, leg_l, leg_r, root=None):
    return [
        ("Root", None, root or (0.0, hip[1], hip[2] * 0.5), hip),
        ("Body", "Root", hip, top),
        ("Head", "Body", top, (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", tail_a, tail_b),
        ("Arm.L", "Body", arm_l[0], arm_l[1]),
        ("Arm.R", "Body", arm_r[0], arm_r[1]),
        ("Leg.L", "Root", leg_l[0], leg_l[1]),
        ("Leg.R", "Root", leg_r[0], leg_r[1]),
    ]


# --------------------------------------------------------------------------------------
# #002 Ivysaur -- stout wide quadruped amphibian stance, fanning leaves, fuller rosebud
# --------------------------------------------------------------------------------------
def build_ivysaur_b1a(spec: dict):
    head_c = (0.0, -0.37, 0.348)
    head_r = (0.210, 0.174, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "frond": "#2d925c",
            "frond_dk": "#185a3d",
            "frond_rib": "#7ad19a",
            "bud_dk": "#a82458",
            "bud_hi": "#f7a8c8",
            "sepal": "#3da669",
            "hi2": "#84d6c4",
            "crown": "#f5d76e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _contoured_patch(front_pts: list[Vector], ctr_pt: Vector, out_nrm: Vector, depth: float = 0.015, pal_top: str = "dark", pal_rim: str = "dark"):
        """Closed surface-hugging patch embedded cleanly into curved skin with zero raised coaster edges."""
        n = len(front_pts)
        if n < 3:
            return
        nrm = out_nrm.normalized()
        avg_cross = V((0.0, 0.0, 0.0))
        for i in range(n):
            avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
        pts_f = front_pts[::-1] if avg_cross.dot(nrm) < 0 else list(front_pts)
        pts_b = [p - nrm * depth for p in pts_f]
        ctr_b = ctr_pt - nrm * (depth * 1.15)
        vr_f = [body.vert(p) for p in pts_f]
        vr_b = [body.vert(p) for p in pts_b]
        vc_f = body.vert(ctr_pt)
        vc_b = body.vert(ctr_b)
        for i in range(n):
            j = (i + 1) % n
            body.face((vr_f[i], vr_f[j], vc_f), pal_top)
            body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
            body.face((vr_b[j], vr_b[i], vc_b), pal_rim)

    def _fern_frond(ctrl, w_max: float, th_max: float):
        """Broad, sweeping, multi-faceted arching verdant fern frond with crisp midrib."""
        pts = core.catmull([V(p) for p in ctrl], samples=6)
        m = len(pts)
        upv = V((0.0, 0.0, 1.0))
        rings = []
        for i, p in enumerate(pts):
            t = i / (m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            lat = upv.cross(tan)
            if lat.length < 1e-4:
                lat = V((1.0, 0.0, 0.0))
            lat.normalize()
            nrm = tan.cross(lat).normalized()
            if nrm.z < 0:
                nrm = -nrm
                lat = -lat
            # Broad graceful fern-leaf silhouette tapering smoothly to a crisp pointed apex
            prof = (math.sin(math.pi * min(1.0, t ** 0.72)) ** 0.58) * (1.0 - 0.14 * t)
            w = max(0.007, w_max * (0.28 * (1.0 - t) + 0.96 * prof))
            h = th_max * (0.36 + 0.64 * prof)
            cup = w * 0.10 * prof
            rings.append(
                [
                    p + lat * w + nrm * (cup - h * 0.08),
                    p + lat * (w * 0.66) + nrm * (h * 0.36 + cup * 0.35),
                    p + lat * (w * 0.24) + nrm * (h * 0.64),
                    p + nrm * (h * 1.18),
                    p - lat * (w * 0.24) + nrm * (h * 0.64),
                    p - lat * (w * 0.66) + nrm * (h * 0.36 + cup * 0.35),
                    p - lat * w + nrm * (cup - h * 0.08),
                    p - lat * (w * 0.45) - nrm * (h * 0.46),
                    p - nrm * (h * 0.72),
                    p + lat * (w * 0.45) - nrm * (h * 0.46),
                ]
            )

        def _lpal(k, idx):
            if idx in (2, 3):
                return "frond_rib"
            if idx in (0, 1, 4, 5):
                return "frond"
            return "frond_dk"

        vr = body.loft(rings, _lpal, closed=True, cap_start="frond_dk")
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.028, "frond")

    def _pleated_bud_petal(
        ang: float,
        base_c: Vector,
        r_vals: tuple[float, float, float, float, float],
        z_vals: tuple[float, float, float, float, float],
        w_mid: float,
        thick: float,
        pal_out: str,
        pal_rib: str,
        pal_in: str,
        twist: float = 0.0,
        apex_pt: Vector | None = None,
    ):
        """Build a closed, pleated crimson-pink tulip-bud petal converging toward the closed bud apex."""
        pts = []
        for s_idx, (rv, zv) in enumerate(zip(r_vals, z_vals)):
            t = s_idx / (len(r_vals) - 1)
            ca = ang + twist * t
            rad_v = V((math.cos(ca), math.sin(ca) * 0.96, 0.0)).normalized()
            p = V((base_c.x, base_c.y, zv)) + rad_v * rv
            if s_idx == len(r_vals) - 1 and apex_pt is not None:
                p = p.lerp(apex_pt, 0.65)
            pts.append(p)
        pts_c = core.catmull(pts, samples=3)
        m = len(pts_c)
        rings = []
        for i, p in enumerate(pts_c):
            t = i / (m - 1)
            ca = ang + twist * t
            rad_v = V((math.cos(ca), math.sin(ca) * 0.96, 0.0)).normalized()
            lat_v = V((-rad_v.y, rad_v.x, 0.0)).normalized()
            tan = (pts_c[min(i + 1, m - 1)] - pts_c[max(i - 1, 0)]).normalized()
            out_n = (rad_v - tan * rad_v.dot(tan))
            if out_n.length < 1e-4:
                out_n = rad_v
            out_n.normalize()
            w = w_mid * (0.48 + 0.54 * math.sin(math.pi * (0.10 + 0.78 * t))) * (1.0 - 0.78 * (t ** 2.2))
            w = max(0.010, w)
            th = thick * (0.58 + 0.42 * math.sin(math.pi * t)) * (1.0 - 0.35 * t)
            pleat = th * 0.54 * (1.0 - 0.5 * t)
            cup = w * 0.22
            rings.append(
                [
                    p + lat_v * w - out_n * cup,
                    p + lat_v * (w * 0.50) + out_n * (th * 0.38),
                    p + out_n * (th * 0.72 + pleat),
                    p - lat_v * (w * 0.50) + out_n * (th * 0.38),
                    p - lat_v * w - out_n * cup,
                    p - out_n * (th * 0.55 + cup * 0.35),
                ]
            )
        vr = body.loft(
            rings,
            lambda k, idx: pal_rib if idx in (1, 2) else (pal_out if idx in (0, 3) else pal_in),
            closed=True,
            cap_start=pal_in,
        )
        tip_dir = (pts_c[-1] - pts_c[-2]).normalized()
        body.fan(vr[-1], pts_c[-1] + tip_dir * 0.014, pal_rib)

    # --- Head: sleek fierce toad-dino cranium, wider dark-lined pointed ears, clean brow & tiny side fangs ---
    body.tag = "head"
    with mat_slot(body, "body"):
        for side in (1, -1):
            # Smooth cheek pads tucked cleanly inside lower skull contour
            body.sphere((0.142 * side, head_c[1] + 0.008, head_c[2] - 0.044), 0.070, 0.072, 0.052, "main", segs=10, rings=5)
            # Sleek chiseled toad brow crest leading into ear base
            brow_pts = [
                V((0.022 * side, head_c[1] - 0.132, head_c[2] + 0.068)),
                V((0.110 * side, head_c[1] - 0.102, head_c[2] + 0.074)),
                V((0.174 * side, head_c[1] - 0.026, head_c[2] + 0.064)),
                V((0.154 * side, head_c[1] + 0.036, head_c[2] + 0.108)),
                V((0.078 * side, head_c[1] - 0.024, head_c[2] + 0.116)),
                V((0.018 * side, head_c[1] - 0.076, head_c[2] + 0.106)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.044, -0.016)), "main", "main", "main", bevel=0.26)
            # Wider pointed triangular cat-toad ear deeply seated inside skull with full dark inner hollow
            ear_pts = [
                V((0.102 * side, head_c[1] + 0.020, head_c[2] + 0.048)),
                V((0.166 * side, head_c[1] + 0.038, head_c[2] + 0.144)),
                V((0.208 * side, head_c[1] + 0.058, head_c[2] + 0.218)),
            ]
            ear_rads = [(0.084, 0.044), (0.052, 0.028), (0.008, 0.006)]
            ear_rings = []
            for idx_e, (ep, (erx, ery)) in enumerate(zip(ear_pts, ear_rads)):
                tan_e = ear_pts[min(idx_e + 1, 2)] - ear_pts[max(idx_e - 1, 0)]
                eu, ev = core.ortho_frame(tan_e, V((0.0, -1.0, 0.0)))
                ear_rings.append(core.axis_ring(ep, eu, ev, erx, ery, 8))
            vr_ear = body.loft(
                ear_rings,
                lambda k, i: "inner" if i in (1, 2, 3) else "main",
                closed=True,
                cap_start="main",
            )
            body.fan(vr_ear[-1], ear_pts[-1] + (ear_pts[-1] - ear_pts[-2]).normalized() * 0.016, "main")

        # Sleek lower jaw shelf cleanly below Joe's chin
        body.sphere((0.0, head_c[1] - 0.036, head_c[2] - 0.108), 0.114, 0.104, 0.040, "main", segs=10, rings=5)

        def _ivy_head_pt(u_deg: float, v_deg: float, grow: float = 0.0020) -> Vector:
            u, v = math.radians(u_deg), math.radians(v_deg)
            return V((
                head_c[0] + (head_r[0] + grow) * math.sin(u) * math.cos(v),
                head_c[1] - (head_r[1] + grow) * math.cos(u) * math.cos(v),
                head_c[2] + (head_r[2] + grow) * math.sin(v),
            ))

        # Flush contoured dark-teal forehead patches
        for uc, vc, ru, rv in ((0.0, 60.0, 15.0, 11.0), (36.0, 50.0, 9.5, 7.5), (-36.0, 50.0, 9.5, 7.5)):
            ctr_p = _ivy_head_pt(uc, vc, grow=0.0028)
            perim = []
            for k in range(8):
                a = 2.0 * math.pi * k / 8.0 + 0.3
                wob = 1.0 + 0.14 * math.sin(a * 3.0 + uc)
                perim.append(_ivy_head_pt(uc + math.cos(a) * ru * wob, vc + math.sin(a) * rv * wob, grow=0.0018))
            out_n = V(((ctr_p.x - head_c[0]) / head_r[0], (ctr_p.y - head_c[1]) / head_r[1], (ctr_p.z - head_c[2]) / head_r[2])).normalized()
            _contoured_patch(perim, ctr_p, out_n, depth=0.015, pal_top="dark", pal_rim="dark")

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            # Neat tiny white cheek fangs cleanly seated on outer lower jaw (ZERO face clipping!)
            body.cone(
                (0.088 * side, head_c[1] - 0.098, head_c[2] - 0.118),
                (0.095 * side, head_c[1] - 0.114, head_c[2] - 0.076),
                0.016,
                "horn",
                segs=6,
            )

    # --- Sleek muscular blue-teal toad-dino torso (18-seg smooth facets + flush contoured patches) ---
    body.tag = "body"
    segs = 18

    def torso_pal(t: float, i: int) -> str:
        d = core.ring_sym_dist(i, segs)
        if d < 3 and 0.10 < t < 0.90:
            return "hi2"
        return "main"

    with mat_slot(body, "body"):
        tube(
            body,
            [(0.0, 0.43, 0.285), (0.0, 0.24, 0.312), (0.0, 0.00, 0.315), (0.0, -0.22, 0.310)],
            [(0.178, 0.158), (0.282, 0.226), (0.296, 0.236), (0.232, 0.194)],
            segs=segs,
            samples=3,
            ventral=(0, 0, -1),
            pal=torso_pal,
            cs="main",
            ce="main",
        )
        tube(
            body,
            [(0.0, -0.18, 0.325), (0.0, -0.28, 0.335), (0.0, -0.35, 0.338)],
            [(0.205, 0.176), (0.184, 0.156), (0.156, 0.130)],
            segs=14,
            samples=2,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
        # Flush contoured dark-teal patches on lateral flanks & haunches (evaluated on exact torso surface)
        for side in (1, -1):
            for cy_s, cz_s, ry_s, rz_s, rx_loc, rz_loc, z0_loc in (
                (0.05, 0.345, 0.068, 0.054, 0.296, 0.236, 0.315),
                (-0.09, 0.285, 0.048, 0.038, 0.270, 0.220, 0.312),
                (0.24, 0.355, 0.060, 0.046, 0.282, 0.226, 0.312),
            ):
                def _torso_x(dz_val: float, rx_v=rx_loc, rz_v=rz_loc, z0_v=z0_loc, cz_v=cz_s) -> float:
                    u_z = max(-0.92, min(0.92, (cz_v + dz_val - z0_v) / rz_v))
                    return rx_v * math.sqrt(max(0.0, 1.0 - u_z * u_z))

                x_ctr = _torso_x(0.0) + 0.0052
                ctr_p = V((x_ctr * side, cy_s, cz_s))
                s_pts = []
                for k in range(8):
                    a = 2.0 * math.pi * k / 8.0 + 0.25
                    wob = 1.0 + 0.14 * math.sin(a * 2.0)
                    dy = math.cos(a) * ry_s * wob
                    dz = math.sin(a) * rz_s * wob
                    x_surf = _torso_x(dz) + 0.0032
                    s_pts.append(V((x_surf * side, cy_s + dy, cz_s + dz)))
                out_n = V((side, 0.0, (cz_s - z0_loc) / rz_loc)).normalized()
                _contoured_patch(s_pts, ctr_p, out_n, depth=0.016, pal_top="dark", pal_rim="dark")

    # --- Thick sturdy 3-clawed planted toad-dino legs + flush outer leg patches ---
    for is_f, sock_x, out_x, ly, tz, rt, rb, paw_w, paw_l, f_tag in (
        (True, 0.225, 0.292, -0.17, 0.258, 0.106, 0.076, 0.134, 0.150, "arm"),
        (False, 0.232, 0.308, 0.255, 0.278, 0.118, 0.080, 0.142, 0.158, "leg"),
    ):
        for side, sfx in ((1, "l"), (-1, "r")):
            tag = f"{f_tag}_{sfx}"
            body.tag = "body"
            body.sphere((sock_x * side, ly, tz), rt * 1.06, rt * 1.12, rt * 1.04, "main", segs=10, rings=6)
            body.tag = tag
            sx0 = (sock_x + (out_x - sock_x) * 0.38) * side
            sx1 = out_x * side
            sx_b = (out_x - 0.010) * side
            if is_f:
                lpts = [
                    ((sx0, ly, tz), rt * 0.96, rt * 1.02),
                    ((sx1 * 1.02, ly + 0.018, tz * 0.54), rt * 0.86, rt * 0.92),
                    ((sx_b, ly - 0.010, 0.040), rb, rb * 1.06),
                ]
            else:
                lpts = [
                    ((sx0, ly, tz), rt * 1.02, rt * 1.08),
                    ((sx1 * 1.03, ly - 0.034, tz * 0.58), rt * 0.88, rt * 0.96),
                    ((sx1 * 1.01, ly + 0.022, tz * 0.28), rb * 1.06, rb * 1.10),
                    ((sx_b, ly - 0.010, 0.040), rb, rb * 1.06),
                ]
            body.limb(lpts, "main", segs=12, cap_start="main", cap_end="dark")
            arched_paw(body, sx_b, ly - 0.040, 0.0, paw_w, paw_l, 0.058, "main", pal_claw="horn", claw_count=3, claw_len=0.048, claw_r=0.015, toe_pal="dark")
            # Flush contoured dark-teal patch on outer leg
            lx_c = sx1 + (0.072 if is_f else 0.080) * side
            lz_c = tz * 0.58
            ctr_l = V((lx_c + 0.004 * side, ly, lz_c))
            leg_spot = []
            for k in range(8):
                a = 2.0 * math.pi * k / 8.0
                wob = 1.0 + 0.14 * math.sin(a * 2.0)
                dy = math.cos(a) * 0.030 * wob
                dz = math.sin(a) * 0.028 * wob
                dx = -0.005 * ((dy / 0.030) ** 2 + (dz / 0.028) ** 2)
                leg_spot.append(V((lx_c + dx * side, ly + dy, lz_c + dz)))
            _contoured_patch(leg_spot, ctr_l, V((side, 0.0, 0.0)), depth=0.015, pal_top="dark", pal_rim="dark")

    body.tag = "tail"
    body.limb([((0.0, 0.41, 0.285), 0.072, 0.068), ((0.0, 0.51, 0.335), 0.044, 0.042), ((0.0, 0.59, 0.385), 0.012, 0.012)], "main", segs=8, cap_start="main", cap_end="dark")

    # --- 5 broad sweeping arched verdant fern fronds + lush closed pleated crimson-pink flower bud ---
    body.tag = "body"
    base = V((0.0, 0.10, 0.48))
    with mat_slot(body, "matte"):
        # Calyx cushion & sturdy stem pedestal seated smoothly into back
        body.sphere(base + V((0.0, 0.0, 0.015)), 0.220, 0.220, 0.095, "frond_dk", segs=14, rings=5)
        body.limb(
            [(base + V((0.0, 0.0, 0.03)), 0.148, 0.148), (base + V((0.0, 0.0, 0.12)), 0.126, 0.126)],
            "frond",
            segs=12,
            cap_start="frond_dk",
            cap_end="sepal",
        )
        # 5 green calyx sepals hugging the lower bud waist cleanly
        for j in range(5):
            ang = 2.0 * math.pi * j / 5.0 + 0.32
            _pleated_bud_petal(
                ang,
                base,
                (0.085, 0.135, 0.185, 0.215, 0.228),
                (0.49, 0.53, 0.57, 0.60, 0.63),
                0.122,
                0.026,
                "sepal",
                "frond",
                "frond_dk",
            )

        # Tall closed teardrop crimson-pink inner bud core (tulip-bud silhouette tapering to pointed top)
        bud_sec = core.Sec(
            [
                (0.53, base.y, 0.135, 0.135, 0.135),
                (0.60, base.y, 0.172, 0.172, 0.172),
                (0.67, base.y, 0.174, 0.174, 0.174),
                (0.75, base.y, 0.144, 0.144, 0.144),
                (0.83, base.y, 0.092, 0.092, 0.092),
                (0.89, base.y, 0.042, 0.042, 0.042),
                (0.93, base.y, 0.015, 0.015, 0.015),
            ],
            pf=0.98,
            pb=0.98,
        )
        bud_rings = [bud_sec.ring(z, 24) for z in bud_sec.z]
        vr_bud = body.loft(
            bud_rings,
            lambda k, i: "bud_dk" if i % 4 == 0 else ("leaf" if k < 4 else "bud_hi"),
            closed=True,
            cap_start="bud_dk",
        )
        bud_apex = base + V((0.0, 0.0, 0.465))
        body.fan(vr_bud[-1], bud_apex, "bud_hi")

        # Two staggered overlapping whorls (5 outer + 5 inner) of pleated closed crimson-pink petals (strict L/R symmetry)
        for j in range(5):
            ang = 2.0 * math.pi * j / 5.0 - math.pi / 2.0
            _pleated_bud_petal(
                ang,
                base,
                (0.115, 0.178, 0.176, 0.108, 0.024),
                (0.54, 0.64, 0.74, 0.85, 0.93),
                0.220,
                0.044,
                "leaf",
                "bud_hi",
                "bud_dk",
                twist=0.0,
                apex_pt=bud_apex,
            )
            # Subtle flush pale-pink contoured spot centered on lower-outer petal belly (strictly symmetric)
            r_v = V((math.cos(ang), math.sin(ang) * 0.96, 0.0)).normalized()
            lat_v = V((-r_v.y, r_v.x, 0.0)).normalized()
            ctr_s = base + r_v * 0.214 + V((0.0, 0.0, 0.185))
            sp_pts = []
            for ks in range(8):
                a_s = 2.0 * math.pi * ks / 8.0
                sp_pts.append(ctr_s + lat_v * (0.022 * math.cos(a_s)) + V((0.0, 0.0, 0.024 * math.sin(a_s))) - r_v * 0.002)
            _contoured_patch(sp_pts, ctr_s, r_v, depth=0.014, pal_top="bud_hi", pal_rim="leaf")

        for j in range(5):
            ang = 2.0 * math.pi * j / 5.0 - math.pi / 2.0 + math.pi / 5.0
            _pleated_bud_petal(
                ang,
                base,
                (0.095, 0.158, 0.154, 0.092, 0.018),
                (0.58, 0.68, 0.78, 0.88, 0.945),
                0.182,
                0.038,
                "leaf",
                "bud_hi",
                "bud_dk",
                twist=0.0,
                apex_pt=bud_apex,
            )

        # 5 broad, sweeping, multi-faceted arching verdant fern fronds (strict L/R symmetry)
        sym_fans = (
            ([(0.07, 0.02, 0.50), (0.24, -0.07, 0.62), (0.41, -0.18, 0.60), (0.54, -0.29, 0.47)], 0.198, 0.030),
            ([(0.08, 0.14, 0.50), (0.27, 0.18, 0.65), (0.47, 0.24, 0.61), (0.64, 0.30, 0.45)], 0.214, 0.032),
        )
        for side in (1, -1):
            for ctrl, wm, thm in sym_fans:
                _fern_frond([(x * side, y, z) for x, y, z in ctrl], wm, thm)
        # 5th proud rear-center arching frond
        _fern_frond(
            [(0.0, 0.17, 0.49), (0.0, 0.34, 0.63), (0.0, 0.50, 0.59), (0.0, 0.64, 0.43)],
            0.204,
            0.030,
        )

    bones = [
        ("Root", None, (0.0, 0.08, 0.14), (0.0, 0.08, 0.28)),
        ("Body", "Root", (0.0, 0.08, 0.28), (0.0, -0.22, 0.34)),
        ("Head", "Body", (0.0, -0.22, 0.34), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, 0.285), (0.0, 0.59, 0.385)),
        ("Arm.L", "Body", (0.27, -0.17, 0.258), (0.31, -0.20, 0.03)),
        ("Arm.R", "Body", (-0.27, -0.17, 0.258), (-0.31, -0.20, 0.03)),
        ("Leg.L", "Root", (0.28, 0.255, 0.278), (0.32, 0.24, 0.03)),
        ("Leg.R", "Root", (-0.28, 0.255, 0.278), (-0.32, 0.24, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def _snout_loft(
    part: core.Part,
    hy: float,
    hz: float,
    stations: tuple[tuple[float, float, float, float, float], ...],
    pal_main: str = "main",
    pal_hi: str = "main_hi",
    pal_bot: str = "belly",
):
    """Build a closed, faceted, downward-sloping reptilian/rhino snout loft cleanly below Joe's chin."""
    rings = []
    for y_off, z_off, rx, rz_top, rz_bot in stations:
        cy = hy + y_off
        cz = hz + z_off
        rings.append([
            V((0.0, cy, cz - rz_bot)),
            V((rx * 0.68, cy + 0.008, cz - rz_bot * 0.70)),
            V((rx, cy + 0.014, cz)),
            V((rx * 0.62, cy + 0.008, cz + rz_top)),
            V((0.0, cy, cz + rz_top)),
            V((-rx * 0.62, cy + 0.008, cz + rz_top)),
            V((-rx, cy + 0.014, cz)),
            V((-rx * 0.68, cy + 0.008, cz - rz_bot * 0.70)),
        ])
    part.loft(
        rings,
        lambda k, i: pal_bot if (k in (1, 2) and i in (0, 1, 7)) else (pal_hi if i in (3, 4, 5) else pal_main),
        closed=True,
        cap_start=pal_main,
        cap_end=pal_hi,
    )


# --------------------------------------------------------------------------------------
# #005 Charmeleon -- fierce forward-leaning athletic crimson raptor-dinosaur, bold swept horn, snout, clawed arms, roaring flame
# --------------------------------------------------------------------------------------
def build_charmeleon_b1a(spec: dict):
    head_c = (0.0, -0.200, 0.945)
    head_r = (0.166, 0.174, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#ef5640",
            "main_dk": "#a82419",
            "cream": "#f5e3b4",
            "cream_sh": "#dcc48e",
            "claw": "#f7f2dc",
            "flame_out": "#e84418",
            "flame_mid": "#f58a22",
            "flame_in": "#ffe048",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )
    tail_tip = (0.0, 0.70, 0.66)
    _register_fx("flame", "Tail", tail_tip, (0.0, 0.74, 1.08))

    def _add_charmeleon_flame(part: core.Part, base: Vector, height: float, radius: float):
        """Roaring multi-layered golden-orange-to-crimson flame solidly seated into the tail tip."""
        prev_kind = part.mat_kind
        prev_tag = part.tag
        part.mat_kind = "emissive"
        bx, by, bz = base

        # Bright golden-yellow inner core
        part.tag = "fx_a"
        in_sec = core.Sec(
            [
                (bz - height * 0.04, by, radius * 0.28, radius * 0.28, radius * 0.28),
                (bz + height * 0.18, by - radius * 0.03, radius * 0.58, radius * 0.54, radius * 0.52),
                (bz + height * 0.44, by - radius * 0.01, radius * 0.48, radius * 0.44, radius * 0.44),
                (bz + height * 0.72, by + radius * 0.02, radius * 0.22, radius * 0.20, radius * 0.22),
            ]
        )
        in_rings = [[V((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 10)] for z in in_sec.z]
        in_vr = part.loft(
            in_rings,
            lambda k, _i: "flame_in" if k <= 1 else "flame_mid",
            closed=True,
            cap_start="flame_in",
        )
        part.fan(in_vr[-1], V((bx + radius * 0.02, by + radius * 0.04, bz + height * 0.90)), "flame_in")

        # Sculpted roaring orange-to-crimson outer body
        part.tag = "fx_b"
        outer_sec = core.Sec(
            [
                (bz - height * 0.08, by, radius * 0.30, radius * 0.30, radius * 0.30),
                (bz + height * 0.08, by + radius * 0.01, radius * 0.68, radius * 0.62, radius * 0.62),
                (bz + height * 0.26, by + radius * 0.03, radius * 0.86, radius * 0.72, radius * 0.78),
                (bz + height * 0.48, by + radius * 0.05, radius * 0.66, radius * 0.56, radius * 0.62),
                (bz + height * 0.72, by + radius * 0.06, radius * 0.36, radius * 0.30, radius * 0.36),
                (bz + height * 0.92, by + radius * 0.05, radius * 0.14, radius * 0.12, radius * 0.14),
            ]
        )
        out_rings = []
        for k, z in enumerate(outer_sec.z):
            ring = outer_sec.ring(z, 12)
            adj = []
            for p in ring:
                if p.y < by - radius * 0.12 and 1 <= k <= 4:
                    adj.append(V((p.x * 0.74 + bx, by - radius * 0.12, p.z)))
                else:
                    adj.append(V((p.x + bx, p.y, p.z)))
            out_rings.append(adj)
        out_vr = part.loft(
            out_rings,
            lambda k, i: "flame_in" if (k in (1, 2) and i in (11, 0)) else ("flame_mid" if k <= 2 else "flame_out"),
            closed=True,
            cap_start="flame_mid",
        )
        part.fan(out_vr[-1], V((bx - radius * 0.02, by + radius * 0.08, bz + height * 1.10)), "flame_out")

        # 6 dynamic roaring outer flame tongues flickering upward and slightly back
        tongue_specs = (
            (0.0, 1.14, 0.52, 0.24, 0.34, "flame_in", "flame_mid", "fx_a"),
            (3.14, 1.06, 0.50, -0.22, 0.36, "flame_mid", "flame_out", "fx_b"),
            (1.05, 0.98, 0.46, 0.34, 0.40, "flame_mid", "flame_out", "fx_b"),
            (-1.05, 0.96, 0.46, -0.32, 0.40, "flame_mid", "flame_out", "fx_b"),
            (2.15, 0.86, 0.42, 0.36, 0.42, "flame_out", "flame_mid", "fx_b"),
            (-2.15, 0.84, 0.42, -0.36, 0.42, "flame_out", "flame_mid", "fx_b"),
        )
        for ang, h_mul, w_mul, twist, r_mul, p_top, p_bot, t_tag in tongue_specs:
            part.tag = t_tag
            sx, cy = math.sin(ang), math.cos(ang)
            sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
            sx_t, cy_t = math.sin(ang + twist * 0.5), math.cos(ang + twist * 0.5)
            b_pt = V((bx + sx * radius * r_mul, by + cy * radius * r_mul * 0.84, bz + height * 0.05))
            m_pt = V((bx + sx_m * radius * 0.86, by + cy_m * radius * 0.74 + radius * 0.10, bz + height * 0.48 * h_mul))
            t_pt = V((bx + sx_t * radius * 0.22, by + cy_t * radius * 0.18 + radius * 0.20, bz + height * h_mul))
            rad_out = V((-sx_m, -cy_m, 0.24)).normalized()
            curved_blade(
                part,
                b_pt,
                m_pt,
                t_pt,
                radius * w_mul,
                radius * w_mul * 1.04,
                radius * 0.24,
                p_top,
                p_bot,
                up_hint=rad_out,
            )

        part.tag = prev_tag
        part.mat_kind = prev_kind

    def _raptor_claw_hand(wrist: Vector, fwd: Vector, up: Vector, side_v: Vector, radius: float):
        """Muscular reptilian palm + 3 articulated clawed raptor fingers with sharp gleaming white claws."""
        fwd_n = fwd.normalized()
        up_n = up.normalized()
        side_n = side_v.normalized()
        palm_u = up_n.cross(fwd_n)
        if palm_u.length < 1e-5:
            palm_u = V((1.0, 0.0, 0.0)).cross(fwd_n)
        palm_u.normalize()
        palm_v = fwd_n.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(pos, palm_u, palm_v, rx, ry, 6)
            for pos, rx, ry in (
                (wrist, radius * 0.74, radius * 0.56),
                (wrist + fwd_n * (radius * 0.58), radius * 1.08, radius * 0.72),
                (wrist + fwd_n * (radius * 1.12), radius * 0.96, radius * 0.58),
            )
        ]
        body.loft(palm_rings, "main_hi", closed=True, cap_start="main", cap_end="main_hi")
        for u_frac in (-1.0, 0.0, 1.0):
            kn = wrist + fwd_n * (radius * 1.05) + side_n * (u_frac * radius * 0.68) + up_n * (radius * 0.04)
            mj = kn + fwd_n * (radius * 0.56) + side_n * (u_frac * radius * 0.22) + up_n * (radius * 0.14)
            cb = mj + fwd_n * (radius * 0.36) - up_n * (radius * 0.12)
            ct = cb + fwd_n * (radius * 0.96) - up_n * (radius * 0.42)
            body.limb(
                [(kn, radius * 0.26), (mj, radius * 0.22), (cb, radius * 0.18)],
                "main_hi",
                segs=5,
                cap_start="main",
                up_hint=up_n,
                smooth_path=False,
            )
            with mat_slot(body, "gloss"):
                body.cone(cb, ct, radius * 0.18, "claw", segs=5, up_hint=up_n, r_tip=0.002)

    # --- Head: fierce raptor cranium, bold swept-back horn, integrated brows, sculpted snout cleanly below Joe's chin
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Bold swept-back crimson cranial horn emerging smoothly from occipital skull
        tube(
            body,
            [
                (0.0, hy - 0.025, hz + 0.015),
                (0.0, hy + 0.075, hz + 0.045),
                (0.0, hy + 0.175, hz + 0.090),
                (0.0, hy + 0.275, hz + 0.145),
                (0.0, hy + 0.365, hz + 0.195),
                (0.0, hy + 0.435, hz + 0.228),
            ],
            [(0.132, 0.122), (0.114, 0.104), (0.088, 0.080), (0.058, 0.054), (0.030, 0.028), (0.009, 0.009)],
            segs=12,
            samples=3,
            ventral=(0, 0, -1),
            pal=lambda t, i: "main_dk" if (core.ring_sym_dist(i, 12) <= 1 and t > 0.18) else "main",
            cs="main",
            ce="main",
        )
        # Occipital skull fullness seamlessly bridging cranium into swept horn
        body.sphere((0.0, hy + 0.068, hz + 0.020), 0.138, 0.142, 0.124, "main", segs=12, rings=6)

        # Sculpted crimson reptilian snout & jaw cleanly sloping away below Joe's chin (zero flat shelf, zero crease)
        _snout_loft(
            body,
            hy,
            hz,
            (
                (0.025, -0.068, 0.132, 0.018, 0.064),
                (-0.070, -0.088, 0.112, 0.020, 0.050),
                (-0.145, -0.104, 0.078, 0.018, 0.036),
                (-0.205, -0.114, 0.042, 0.012, 0.022),
            ),
            pal_main="main",
            pal_hi="main_hi",
            pal_bot="cream",
        )
        # Cheek fullness & sleek integrated supraorbital brow ridges framing Joe's forehead
        for side in (1, -1):
            body.sphere((0.102 * side, hy - 0.022, hz - 0.048), 0.066, 0.072, 0.052, "main", segs=10, rings=5)
            brow_pts = [
                V((0.026 * side, hy - 0.094, hz + 0.116)),
                V((0.086 * side, hy - 0.074, hz + 0.122)),
                V((0.130 * side, hy - 0.018, hz + 0.102)),
                V((0.090 * side, hy - 0.034, hz + 0.092)),
                V((0.026 * side, hy - 0.072, hz + 0.098)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.048, -0.028)), "main_hi", "main_dk", "main", bevel=0.24)

    # --- Forward-leaning athletic raptor S-curve torso & neck with strictly symmetric pale-cream belly
    body.tag = "body"
    with mat_slot(body, "matte"):
        neck_sec = core.Sec(
            [
                (0.64, -0.096, 0.134, 0.120, 0.138),
                (0.75, -0.140, 0.116, 0.104, 0.122),
                (0.84, -0.172, 0.108, 0.098, 0.114),
                (0.90, -0.190, 0.106, 0.096, 0.112),
            ],
            pf=0.90,
            pb=1.0,
        )
        neck_front_w = core.ring_front_set(18, 2)
        neck_front_n = core.ring_front_set(18, 1)
        neck_back = core.ring_back_set(18, 2)
        body.loft(
            [neck_sec.ring(z, 18) for z in neck_sec.z],
            lambda k, i: "cream" if ((k == 0 and i in neck_front_w) or (k in (1, 2) and i in neck_front_n)) else ("main_dk" if i in neck_back else "main"),
            closed=True,
            cap_start="main",
            cap_end="main",
        )

        torso_sec = core.Sec(
            [
                (0.19, 0.074, 0.128, 0.118, 0.134),
                (0.27, 0.056, 0.184, 0.166, 0.186),
                (0.36, 0.032, 0.196, 0.176, 0.194),
                (0.45, -0.004, 0.176, 0.156, 0.176),
                (0.55, -0.050, 0.166, 0.148, 0.168),
                (0.64, -0.090, 0.148, 0.134, 0.152),
                (0.69, -0.108, 0.128, 0.116, 0.134),
            ],
            pf=0.88,
            pb=1.0,
        )
        t_segs = 20
        t_rings = [torso_sec.ring(z, t_segs) for z in torso_sec.z]
        belly_wide = core.ring_front_set(t_segs, 3)
        belly_mid = core.ring_front_set(t_segs, 2)
        belly_tip = core.ring_front_set(t_segs, 1)
        t_back = core.ring_back_set(t_segs, 3)

        def _torso_pal(k: int, i: int) -> str:
            if k == 0 and i in belly_mid:
                return "cream_sh"
            if k in (1, 2) and i in belly_wide:
                return "cream"
            if k in (3, 4) and i in belly_mid:
                return "cream"
            if k == 5 and i in belly_tip:
                return "cream"
            return "main_dk" if i in t_back else "main"

        body.loft(t_rings, _torso_pal, closed=True, cap_start="main_dk", cap_end="main")

    # --- Fierce muscular forward-reaching battle arms with sharp gleaming white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.132 * side, -0.082, 0.616), 0.074, 0.074, 0.072, "main", segs=10, rings=6)
        body.tag = tag
        sh = V((0.118 * side, -0.082, 0.614))
        el = V((0.242 * side, -0.116, 0.556))
        fa = V((0.258 * side, -0.228, 0.562))
        wr = V((0.214 * side, -0.324, 0.588))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, fa, wr],
                [(0.068, 0.066), (0.056, 0.054), (0.048, 0.046), (0.042, 0.040)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main_hi",
            )
            _raptor_claw_hand(
                wr,
                V((-0.34 * side, -0.88, -0.16)),
                V((0.16 * side, -0.14, 0.97)),
                V((0.92 * side, -0.34 * side, 0.0)),
                0.054,
            )

    # --- Muscular bent raptor thighs with stomping 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.132 * side, 0.044, 0.308), 0.120, 0.132, 0.118, "main", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.108 * side, 0.044, 0.308), 0.114, 0.126),
                    ((0.174 * side, -0.062, 0.194), 0.092, 0.104),
                    ((0.164 * side, 0.012, 0.098), 0.064, 0.070),
                    ((0.164 * side, -0.018, 0.038), 0.056, 0.062),
                ],
                lambda k, _i: "main" if k <= 3 else "main_dk",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=True,
            )
            arched_paw(
                body,
                0.164 * side,
                -0.074,
                0.0,
                0.134,
                0.196,
                0.066,
                "main",
                pal_claw="claw",
                claw_count=3,
                claw_len=0.064,
                claw_r=0.018,
                toe_pal="main_hi",
            )

    # --- Powerful sweeping arched crimson tail (symmetric cream underside) + roaring multi-layered flame
    body.tag = "tail"
    tail_ctrl = [(0.0, 0.08, 0.295), (0.0, 0.27, 0.215), (0.0, 0.48, 0.255), (0.0, 0.63, 0.440), tail_tip]
    tail_rad = [(0.136, 0.128), (0.106, 0.100), (0.078, 0.074), (0.056, 0.054), (0.034, 0.034)]
    with mat_slot(body, "matte"):
        tube(
            body,
            tail_ctrl,
            tail_rad,
            segs=14,
            samples=4,
            ventral=(0, 0, -1),
            pal=lambda t, i: ("cream_sh" if t < 0.35 else "cream") if (core.ring_sym_dist(i, 14) <= 1 and t < 0.82) else "main",
            cs="main_dk",
            ce="flame_mid",
        )
    _add_charmeleon_flame(body, V(tail_tip) - V((0.0, 0.0, 0.020)), height=0.43, radius=0.155)

    bones = _joe_bones_biped(
        (0.0, 0.04, 0.33),
        (0.0, -0.10, 0.76),
        head_c,
        head_r,
        (0.0, 0.10, 0.295),
        tail_tip,
        ((0.132, -0.082, 0.616), (0.214, -0.324, 0.588)),
        ((-0.132, -0.082, 0.616), (-0.214, -0.324, 0.588)),
        ((0.132, 0.044, 0.308), (0.164, -0.018, 0.038)),
        ((-0.132, 0.044, 0.308), (-0.164, -0.018, 0.038)),
        root=(0.0, 0.04, 0.22),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #010 Caterpie -- plump bulbous green head, scarlet Y-osmeterium, horizontally-curving emerald body,
#                  cream-yellow belly, solid bright-yellow flank spots, 4 grounded suction feet, tapered yellow tail tip
# --------------------------------------------------------------------------------------
def build_caterpie_b1a(spec: dict):
    head_c = (0.0, -0.310, 0.505)
    head_r = (0.228, 0.214, 0.208)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f7eba8",
            "belly_dk": "#dec976",
            "spot": "#f7df48",
            "spot_hi": "#fff07a",
            "spot_dk": "#d4b222",
            "main_hi": "#74de66",
            "main_dk": "#369634",
            "y_red": "#ef3a24",
            "y_hi": "#ff694e",
            "y_dk": "#b51d10",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.74, 0.72),
        sculpt_segs=18,
        sculpt_rings=12,
    )

    # Smooth rounded lower-jaw/chin & neck collar seamlessly uniting plump head into proud chest
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.320, 0.372), 0.128, 0.114, 0.080, "main", segs=12, rings=7)
        body.sphere((0.0, -0.265, 0.402), 0.172, 0.156, 0.128, "main_dk", segs=14, rings=7)

    # Plump horizontally-curving segmented green caterpillar body + tapered bright-yellow tail tip
    # Nodes: (y, z, rx, rz, tag, role)  role: "neck" | "green" | "tail_tip"
    seg_nodes = [
        (-0.255, 0.422, 0.170, 0.158, "body", "neck"),
        (-0.185, 0.305, 0.214, 0.194, "body", "green"),
        (-0.065, 0.210, 0.236, 0.206, "body", "green"),
        (0.085, 0.185, 0.234, 0.202, "body", "green"),
        (0.240, 0.195, 0.216, 0.188, "body", "green"),
        (0.390, 0.232, 0.184, 0.164, "tail", "green"),
        (0.525, 0.292, 0.142, 0.130, "tail", "green"),
        (0.635, 0.365, 0.096, 0.090, "tail", "green"),
        (0.715, 0.428, 0.068, 0.065, "tail", "tail_tip"),
        (0.772, 0.476, 0.036, 0.036, "tail", "tail_tip"),
    ]

    raw_pts = [V((0.0, s[0], s[1])) for s in seg_nodes]
    raw_rads = [V((s[2], s[3], 0.0)) for s in seg_nodes]
    stations = []  # (pos, rx, rz, tag, role, is_crease)
    for k in range(len(seg_nodes)):
        p_cur = raw_pts[k]
        rx_c, rz_c = raw_rads[k].x, raw_rads[k].y
        tag_c, role_c = seg_nodes[k][4], seg_nodes[k][5]
        stations.append((p_cur, rx_c, rz_c, tag_c, role_c, False))
        if k < len(seg_nodes) - 1:
            p_nxt = raw_pts[k + 1]
            rx_n, rz_n = raw_rads[k + 1].x, raw_rads[k + 1].y
            tag_n, role_n = seg_nodes[k + 1][4], seg_nodes[k + 1][5]
            if role_c == "green" and role_n == "green":
                # Smooth plump cosine caterpillar cushion bead between gentle inter-segment creases
                for frac in (0.20, 0.36, 0.50, 0.64, 0.80):
                    rx_lin = rx_c * (1.0 - frac) + rx_n * frac
                    rz_lin = rz_c * (1.0 - frac) + rz_n * frac
                    env = 1.0 - 0.09 * (0.5 - 0.5 * math.cos(2.0 * math.pi * frac))
                    st_tag = tag_c if frac < 0.50 else tag_n
                    st_role = role_c if frac < 0.50 else role_n
                    stations.append((p_cur.lerp(p_nxt, frac), rx_lin * env, rz_lin * env, st_tag, st_role, abs(frac - 0.50) < 0.05))
            elif role_n == "tail_tip":
                for frac in (0.33, 0.67):
                    rx_lin = rx_c * (1.0 - frac) + rx_n * frac
                    rz_lin = rz_c * (1.0 - frac) + rz_n * frac
                    env = 0.92 if abs(frac - 0.33) < 0.1 and role_c == "green" else 1.0
                    st_tag = tag_c if frac < 0.50 else tag_n
                    st_role = role_c if frac < 0.50 else role_n
                    stations.append((p_cur.lerp(p_nxt, frac), rx_lin * env, rz_lin * env, st_tag, st_role, abs(frac - 0.33) < 0.1 and role_c == "green"))
            else:
                for frac in (0.33, 0.67):
                    rx_lin = rx_c * (1.0 - frac) + rx_n * frac
                    rz_lin = rz_c * (1.0 - frac) + rz_n * frac
                    st_tag = tag_c if frac < 0.50 else tag_n
                    st_role = role_c if frac < 0.50 else role_n
                    stations.append((p_cur.lerp(p_nxt, frac), rx_lin, rz_lin, st_tag, st_role, False))

    n_seg = 20
    rings = []
    ring_meta = []
    m_st = len(stations)
    with mat_slot(body, "matte"):
        for idx, (pos, rx, rz, tag, role, is_crease) in enumerate(stations):
            tan = stations[min(idx + 1, m_st - 1)][0] - stations[max(idx - 1, 0)][0]
            if tan.length < 1e-6:
                tan = V((0.0, 1.0, 0.0))
            tan.normalize()
            lat = V((1.0, 0.0, 0.0))
            vent = lat.cross(tan).normalized()
            if vent.z > 0.0:
                vent = -vent
            ring = []
            for i in range(n_seg):
                th = 2.0 * math.pi * i / n_seg
                # i=0 is exact ventral center; i and n_seg-i are exact L/R mirror pairs
                pt = pos + vent * (rz * math.cos(th)) + lat * (rx * math.sin(th))
                ring.append(pt)
            rings.append(ring)
            ring_meta.append((tag, role, is_crease))

        vr = []
        for ring, (tag, _role, _cr) in zip(rings, ring_meta):
            body.tag = tag
            vr.append([body.vert(p) for p in ring])
        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            _tag, role_k, cr_k = ring_meta[k]
            _tag_n, role_n, cr_n = ring_meta[k + 1]
            crease = cr_k or cr_n
            for i in range(n_seg):
                j = (i + 1) % n_seg
                d_i = min(i, n_seg - i)
                d_j = min(j, n_seg - j)
                is_ventral = (d_i <= 3 and d_j <= 3) or (d_i + d_j <= 6)
                is_dorsal = min(abs(i - n_seg // 2), n_seg - abs(i - n_seg // 2)) <= 2 and min(abs(j - n_seg // 2), n_seg - abs(j - n_seg // 2)) <= 2
                if role_k == "tail_tip" and role_n == "tail_tip":
                    p_name = "belly_dk" if crease else "belly"
                elif role_n == "tail_tip":
                    p_name = "belly_dk"
                elif is_ventral and role_k != "neck":
                    p_name = "belly_dk" if crease else "belly"
                elif is_dorsal and not crease and role_k == "green":
                    p_name = "main_hi"
                else:
                    p_name = "main_dk" if crease else "main"
                body.face((a[i], a[j], b[j], b[i]), p_name)
        body.face(vr[0][::-1], "main_dk")
        body.tag = "tail"
        body.fan(vr[-1], V((0.0, 0.806, 0.502)), "belly")

        # Continuous cream-yellow ventral chest & belly underside pillows (strictly L/R symmetric)
        body.tag = "body"
        for by, bz, brx, bry, brz in (
            (-0.228, 0.278, 0.136, 0.088, 0.072),
            (-0.180, 0.212, 0.156, 0.098, 0.076),
            (-0.065, 0.120, 0.172, 0.110, 0.076),
            (0.085, 0.098, 0.170, 0.108, 0.074),
            (0.240, 0.114, 0.152, 0.098, 0.068),
        ):
            body.sphere((0.0, by, bz), brx, bry, brz, "belly", segs=14, rings=7)

    # Crisp raised solid bright-yellow circular flank spots contoured flush onto segments 1..4 (strictly L/R symmetric)
    spot_specs = [
        ("body", -0.172, 0.305, 0.210, 0.064, 0.060, 0.30, 0.15),
        ("body", -0.056, 0.216, 0.232, 0.054, 0.050, 0.14, 0.06),
        ("body", 0.092, 0.194, 0.230, 0.048, 0.044, 0.00, 0.00),
        ("body", 0.246, 0.204, 0.212, 0.040, 0.038, -0.14, -0.05),
    ]
    with mat_slot(body, "gloss"):
        for stag, sy, sz, flank_x, ry_sp, rz_sp, tilt_x, yaw_y in spot_specs:
            body.tag = stag
            for side in (1, -1):
                n_ring = 14
                out_ring, mid_ring = [], []
                for idx_r in range(n_ring):
                    ang = 2.0 * math.pi * idx_r / n_ring
                    dy = ry_sp * math.cos(ang)
                    dz = rz_sp * math.sin(ang)
                    dy_rot = dy * math.cos(tilt_x) - dz * math.sin(tilt_x)
                    dz_rot = dy * math.sin(tilt_x) + dz * math.cos(tilt_x)
                    # Seat perimeter deeply into curved flank curvature so zero gap/hover
                    x_base = (flank_x - 0.024) * side - dy_rot * yaw_y * side
                    x_crest = (flank_x + 0.005) * side - dy_rot * yaw_y * side
                    out_ring.append(V((x_base, sy + dy_rot, sz + dz_rot)))
                    mid_ring.append(V((x_crest, sy + dy_rot * 0.72, sz + dz_rot * 0.72)))
                v_out = [body.vert(p) for p in out_ring]
                v_mid = [body.vert(p) for p in mid_ring]
                v_ctr = body.vert(V(((flank_x + 0.011) * side, sy, sz)))
                for idx_r in range(n_ring):
                    nxt_r = (idx_r + 1) % n_ring
                    if side == 1:
                        body.face((v_out[idx_r], v_out[nxt_r], v_mid[nxt_r], v_mid[idx_r]), "spot_dk")
                        body.face((v_mid[idx_r], v_mid[nxt_r], v_ctr), "spot")
                    else:
                        body.face((v_out[nxt_r], v_out[idx_r], v_mid[idx_r], v_mid[nxt_r]), "spot_dk")
                        body.face((v_mid[nxt_r], v_mid[idx_r], v_ctr), "spot")

    # 4 cute rounded suction feet cleanly grounded on Z=0 (bottoms at z=0.000)
    with mat_slot(body, "matte"):
        for tag_l, tag_r, y_sock, y_pad, x_p, z_sock, z_pad, r_pad in (
            ("arm_l", "arm_r", -0.078, -0.092, 0.118, 0.096, 0.044, (0.056, 0.062, 0.044)),
            ("leg_l", "leg_r", 0.165, 0.165, 0.122, 0.096, 0.044, (0.056, 0.062, 0.044)),
        ):
            for side, tag in ((1, tag_l), (-1, tag_r)):
                body.tag = "body"
                body.sphere((x_p * side, y_sock, z_sock), 0.052, 0.054, 0.052, "main_dk", segs=10, rings=6)
                body.tag = tag
                body.sphere((x_p * side, y_sock, z_sock - 0.020), 0.048, 0.050, 0.046, "belly_dk", segs=10, rings=6)
                body.sphere(((x_p + 0.010) * side, y_pad, z_pad), r_pad[0], r_pad[1], r_pad[2], "belly", segs=12, rings=7)

    # Bold glossy scarlet Y-shaped osmeterium horn deeply rooted inside skull brow
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.320, 0.696), 0.058, 0.052, 0.042, "y_dk", segs=12, rings=6)
        stem_top = (0.0, -0.352, 0.785)
        catmull_tube(
            body,
            [V((0.0, -0.305, 0.610)), V((0.0, -0.332, 0.700)), V(stem_top)],
            [(0.056, 0.054), (0.048, 0.046), (0.046, 0.044)],
            segs=12,
            samples=2,
            pal_fn="y_red",
            cap_start="y_dk",
            cap_end="y_red",
        )
        body.sphere(stem_top, 0.050, 0.048, 0.044, "y_red", segs=12, rings=6)
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.008 * side, -0.352, 0.778)),
                    V((0.078 * side, -0.382, 0.842)),
                    V((0.145 * side, -0.405, 0.888)),
                    V((0.188 * side, -0.414, 0.916)),
                    V((0.204 * side, -0.418, 0.926)),
                ],
                [(0.044, 0.042), (0.040, 0.040), (0.042, 0.042), (0.038, 0.038), (0.014, 0.014)],
                segs=12,
                samples=2,
                pal_fn=lambda k, tot: "y_hi" if k >= tot - 3 else "y_red",
                cap_start="y_red",
                cap_end="y_hi",
            )
            body.sphere((0.194 * side, -0.416, 0.920), 0.038, 0.036, 0.036, "y_hi", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.10, 0.12), (0.0, 0.08, 0.24)),
        ("Body", "Root", (0.0, 0.08, 0.24), (0.0, -0.19, 0.38)),
        ("Head", "Body", (0.0, -0.19, 0.38), (0.0, -0.310, 0.66)),
        ("Tail", "Body", (0.0, 0.38, 0.23), (0.0, 0.76, 0.47)),
        ("Arm.L", "Body", (0.118, -0.078, 0.096), (0.128, -0.092, 0.01)),
        ("Arm.R", "Body", (-0.118, -0.078, 0.096), (-0.128, -0.092, 0.01)),
        ("Leg.L", "Root", (0.122, 0.165, 0.096), (0.132, 0.165, 0.01)),
        ("Leg.R", "Root", (-0.122, 0.165, 0.096), (-0.132, 0.165, 0.01)),
    ]
    def _caterpie_tail_blend(co):
        t = core.smooth(0.28, 0.48, co.y)
        return {"Body": 1.0 - t, "Tail": t}

    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="quadruped",
        face_target=head_c,
        weight_overrides={
            "body": lambda co: _caterpie_tail_blend(co) if co.y > 0.28 else {"Body": 1.0},
            "tail": lambda co: _caterpie_tail_blend(co) if co.y < 0.48 else {"Tail": 1.0},
        },
    )


# --------------------------------------------------------------------------------------
# #011 Metapod -- crescent-shaped angular chrysalis, sharp dorsal ridge, faceted plates
# --------------------------------------------------------------------------------------
def build_metapod_b1a(spec: dict):
    flush_c = (0.0, -0.212, 0.742)
    flush_r = (0.168, 0.156, 0.144)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "plate_hi": "#9be868",
            "plate_mid": "#5cc246",
            "plate_dk": "#367c2a",
            "seam": "#23541c",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="head",
        flush_rim="seam",
        flush_rim_width=0.010,
        flush_protrude=0.015,
    )

    body.tag = "body"
    # Iconic Gen-1 Metapod: sleek crescent-curved armored emerald chrysalis
    # - Pointed curved top apex curving cleanly forward/up
    # - Sleek integrated pointed front nose-keel sweeping cleanly below Joe's chin (NO flat ledge!)
    # - Sharp pointed curved dorsal spine keel at mid-upper back (+Y)
    # - Crisp armored angular carapace ridges/segments wrapping smoothly along front & back curves
    # - Pointed curved lower tail keel sweeping backward/upward (min_z >= 0.0)

    # 20-vertex angular emerald carapace cross-section (strictly L/R symmetric):
    # i=0 is front prow keel (-Y), i=10 is sharp dorsal spine keel (+Y)
    pupa_shape = [
        (0.00, -1.10),   # 0: front prow / nose-beak keel (-Y)
        (0.28, -1.00),   # 1: front-right inner bevel
        (0.56, -0.82),   # 2: front-right visor bevel
        (0.80, -0.56),   # 3: right cheek armor facet
        (0.98, -0.24),   # 4: right front-flank shield
        (1.04, 0.08),    # 5: right armored lateral ridge
        (0.94, 0.38),    # 6: right rear-flank slope
        (0.72, 0.66),    # 7: right back bevel
        (0.44, 0.90),    # 8: right dorsal spine slope
        (0.18, 1.08),    # 9: right dorsal keel bevel
        (0.00, 1.24),    # 10: sharp dorsal spine keel (+Y)
        (-0.18, 1.08),   # 11: left dorsal keel bevel
        (-0.44, 0.90),   # 12: left dorsal spine slope
        (-0.72, 0.66),   # 13: left back bevel
        (-0.94, 0.38),   # 14: left rear-flank slope
        (-1.04, 0.08),   # 15: left armored lateral ridge
        (-0.98, -0.24),  # 16: left front-flank shield
        (-0.80, -0.56),  # 17: left cheek armor facet
        (-0.56, -0.82),  # 18: front-left visor bevel
        (-0.28, -1.00),  # 19: front-left inner bevel
    ]
    n_p = len(pupa_shape)

    # Crescent stations from upturned pointed lower tail keel -> grounded belly -> sleek forward crescent & nose-keel -> hood -> top apex
    # (pos, (rx, ry), band_tag, front_keel_boost, dorsal_keel_boost)
    hull_stations = [
        # Upturned pointed lower tail keel (+Y)
        ((0.0, 0.525, 0.435), (0.012, 0.014), "hi", 0.00, 0.20),
        ((0.0, 0.468, 0.352), (0.044, 0.044), "mid", 0.00, 0.22),
        ((0.0, 0.402, 0.288), (0.074, 0.070), "mid", 0.00, 0.24),
        # Tail segment seam 1
        ((0.0, 0.382, 0.275), (0.072, 0.068), "seam", 0.00, 0.22),
        ((0.0, 0.358, 0.262), (0.092, 0.088), "hi", 0.00, 0.26),
        ((0.0, 0.278, 0.222), (0.120, 0.112), "mid", 0.02, 0.30),
        # Segment seam 2
        ((0.0, 0.256, 0.214), (0.116, 0.108), "seam", 0.02, 0.28),
        ((0.0, 0.232, 0.208), (0.138, 0.128), "hi", 0.03, 0.34),
        ((0.0, 0.136, 0.194), (0.162, 0.146), "mid", 0.04, 0.42),
        # Segment seam 3 (grounded lower curve)
        ((0.0, 0.112, 0.194), (0.158, 0.142), "seam", 0.04, 0.44),
        ((0.0, 0.088, 0.196), (0.174, 0.156), "hi", 0.05, 0.52),
        ((0.0, -0.015, 0.208), (0.188, 0.166), "mid", 0.06, 0.68),
        # Segment seam 4 (lower belly -> rising sleek chest & dorsal spine)
        ((0.0, -0.038, 0.218), (0.184, 0.162), "seam", 0.06, 0.76),
        ((0.0, -0.060, 0.230), (0.194, 0.168), "hi", 0.08, 0.92),
        ((0.0, -0.132, 0.312), (0.198, 0.170), "mid", 0.10, 1.16),
        # Segment seam 5 -> sleek chest & single sharp pointed dorsal spine keel!
        ((0.0, -0.150, 0.342), (0.194, 0.166), "seam", 0.12, 1.24),
        ((0.0, -0.166, 0.374), (0.202, 0.170), "hi", 0.16, 1.42),
        ((0.0, -0.196, 0.472), (0.200, 0.168), "mid", 0.26, 1.62),
        ((0.0, -0.208, 0.542), (0.198, 0.164), "hi", 0.44, 1.42),   # crisp pointed front nose-keel
        # Neck seam & transition into upper armored face hood
        ((0.0, -0.212, 0.584), (0.192, 0.158), "seam", 0.16, 1.04),
        ((0.0, -0.212, 0.618), (0.198, 0.160), "hi", 0.08, 0.78),
        ((0.0, -0.212, 0.664), (0.202, 0.158), "mid", 0.00, 0.58),
        # Armored hood framing Joe's face cleanly (ZERO clipping)
        ((0.0, -0.212, 0.742), (0.198, 0.154), "mid", 0.00, 0.44),
        ((0.0, -0.218, 0.822), (0.178, 0.144), "hi", 0.06, 0.34),
        # Upper hood seam & curved pointed top apex
        ((0.0, -0.230, 0.858), (0.168, 0.138), "seam", 0.06, 0.28),
        ((0.0, -0.246, 0.902), (0.154, 0.128), "hi", 0.16, 0.30),
        ((0.0, -0.284, 0.985), (0.106, 0.096), "mid", 0.24, 0.28),
        ((0.0, -0.328, 1.062), (0.048, 0.048), "hi", 0.26, 0.22),
        ((0.0, -0.362, 1.115), (0.012, 0.014), "hi", 0.18, 0.14),
    ]

    with mat_slot(body, "matte"):
        pts = [V(s[0]) for s in hull_stations]
        m_st = len(pts)
        fwd_list = [None] * m_st
        prev_fwd = V((0.0, -1.0, 0.0))
        for k in range(m_st - 1, -1, -1):
            tan = pts[min(k + 1, m_st - 1)] - pts[max(k - 1, 0)]
            if tan.length < 1e-6:
                tan = V((0.0, 0.0, 1.0))
            tan.normalize()
            lat = V((1.0, 0.0, 0.0))
            fwd = tan.cross(lat)
            if fwd.length < 1e-5:
                fwd = prev_fwd
            else:
                fwd.normalize()
                if fwd.dot(prev_fwd) < 0.0:
                    fwd = -fwd
            prev_fwd = fwd
            fwd_list[k] = fwd

        rings = []
        for k, (pos, (rx, ry), band_t, f_boost, d_boost) in enumerate(hull_stations):
            lat = V((1.0, 0.0, 0.0))
            fwd = fwd_list[k]
            visor_t = max(0.0, 1.0 - abs(pos[2] - 0.742) / 0.132)
            ring = []
            for idx_p, (ax, ay) in enumerate(pupa_shape):
                ax_eff = ax
                ay_eff = ay
                if visor_t > 0.0 and ay < -0.25:
                    ay_eff = ay * (1.0 - 0.22 * visor_t)
                elif ay < 0.0:
                    w_f = max(0.0, (-ay - 0.30) / 0.80)
                    ay_eff -= f_boost * (w_f ** 1.55)
                if ay > 0.30:
                    w_d = max(0.0, (ay - 0.30) / 0.94)
                    ay_eff += d_boost * (w_d ** 1.55)
                    if idx_p in (8, 9, 11, 12):
                        ax_eff *= max(0.36, 1.0 - 0.22 * min(1.8, d_boost))
                if band_t == "hi" and idx_p in (5, 15):
                    ax_eff *= 1.05
                ring.append(V(pos) + lat * (rx * ax_eff) + fwd * (-ry * ay_eff))
            rings.append(ring)

        vr = [[body.vert(p) for p in ring] for ring in rings]
        for k in range(len(vr) - 1):
            b1 = hull_stations[k][2]
            b2 = hull_stations[k + 1][2]
            for i in range(n_p):
                j = (i + 1) % n_p
                d = core.ring_sym_dist(i, n_p)
                if b2 == "seam" or (b1 == "seam" and b2 == "seam"):
                    nm = "seam"
                elif b2 == "hi" or d <= 1 or d >= 9:
                    nm = "plate_hi"
                elif d in (4, 5, 6, 7):
                    nm = "plate_dk"
                else:
                    nm = "plate_mid"
                body.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
        body.face(vr[0][::-1], "plate_dk")
        body.face(vr[-1], "plate_hi")

        # Sleek beveled lateral armor shields wrapping smoothly along the lower crescent flanks
        for seg_z0, seg_z1, seg_y0, seg_y1, seg_x in (
            (0.255, 0.335, -0.055, -0.115, 0.184),
            (0.380, 0.468, -0.140, -0.190, 0.190),
        ):
            for side in (1, -1):
                pts_sh = [
                    V((seg_x * 0.78 * side, seg_y0 - 0.05, seg_z0)),
                    V((seg_x * side, seg_y0 + 0.04, seg_z0 + 0.01)),
                    V((seg_x * 0.96 * side, seg_y1 + 0.04, seg_z1 - 0.01)),
                    V((seg_x * 0.74 * side, seg_y1 - 0.05, seg_z1)),
                ]
                body.bevel_plate(
                    pts_sh,
                    lambda pt, s=side: V((-0.032 * s, 0.016, 0.004)),
                    "plate_hi",
                    "plate_dk",
                    "seam",
                    bevel=0.24,
                )

        # Flush L/R cheek-armor bevels framing Joe's face cleanly (zero floating brow bars)
        body.tag = "head"
        for side in (1, -1):
            cheek_pts = [
                V((0.148 * side, -0.262, 0.652)),
                V((0.202 * side, -0.226, 0.695)),
                V((0.196 * side, -0.218, 0.785)),
                V((0.150 * side, -0.232, 0.828)),
            ]
            body.bevel_plate(
                cheek_pts,
                V((-0.036 * side, 0.046, 0.0)),
                "plate_hi",
                "plate_dk",
                "seam",
                bevel=0.22,
            )

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.02, 0.28)),
        ("Body", "Root", (0.0, 0.02, 0.28), (0.0, -0.20, 0.60)),
        ("Head", "Body", (0.0, -0.20, 0.60), (0.0, -0.34, 1.11)),
        ("Tail", "Root", (0.0, 0.20, 0.22), (0.0, 0.52, 0.43)),
        ("Arm.L", "Body", (0.13, -0.14, 0.49), (0.19, -0.14, 0.43)),
        ("Arm.R", "Body", (-0.13, -0.14, 0.49), (-0.19, -0.14, 0.43)),
        ("Leg.L", "Root", (0.08, 0.04, 0.20), (0.08, 0.02, 0.12)),
        ("Leg.R", "Root", (-0.08, 0.04, 0.20), (-0.08, 0.02, 0.12)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
        hover_z=0.0,
        weight_overrides={
            "body": lambda co: {"Body": 1.0 - core.smooth(0.50, 0.66, co.z), "Head": core.smooth(0.50, 0.66, co.z)},
        },
    )


# --------------------------------------------------------------------------------------
# #008 Wartortle -- agile periwinkle turtle, lush layered wing-ears, flush cream plastron, hexagonal shell, billowing spiral cloud tail
# --------------------------------------------------------------------------------------
def build_wartortle_b1a(spec: dict):
    from mathutils import Euler  # local import allowed inside function body

    head_c = (0.0, -0.056, 0.728)
    head_r = (0.184, 0.174, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#7ca6eb",
            "main_dk": "#3d62a8",
            "shell": "#8a4b24",
            "shell_hi": "#ad6335",
            "shell_dk": "#5a2d12",
            "rim": "#f6f2e7",
            "plastron": "#f2dfa6",
            "plastron_dk": "#d4b472",
            "ear_base": "#9ec2f2",
            "ear_hi": "#e6f4ff",
            "foam": "#fbfdff",
            "claw": "#f6f2e6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _wt_curved_belly_rings(sec: core.Sec, z_spans: list[tuple[float, float]], segs: int, half_w: int):
        rem = segs - 2 * half_w
        rings = []
        for z, span in z_spans:
            thetas = [0.0] * segs
            thetas[0] = -math.pi * 0.5
            for m in range(1, half_w + 1):
                ang = span * (m / half_w)
                thetas[m] = -math.pi * 0.5 + ang
                thetas[segs - m] = -math.pi * 0.5 - ang
            back_arc = 2.0 * math.pi - 2.0 * span
            for j in range(1, rem):
                thetas[half_w + j] = (-math.pi * 0.5 + span) + back_arc * (j / rem)
            rings.append([sec.pt(th, z) for th in thetas])
        return rings

    def _wave_ear_plume(
        side: int,
        ctrl: list[Vector],
        widths: list[float],
        thicks: list[float],
        roll_angles: list[float],
        tip_start: float = 0.50,
    ):
        pts = core.catmull(ctrl, samples=3)
        ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=3)
        ts = core.catmull([V((t, 0.0, 0.0)) for t in thicks], samples=3)
        rs = core.catmull([V((a, 0.0, 0.0)) for a in roll_angles], samples=3)
        m = len(pts)
        base_n = V((-0.30 * side, 0.88, -0.36)).normalized()
        rings = []
        for i, p in enumerate(pts):
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            nrm0 = (base_n - tan * base_n.dot(tan)).normalized()
            lat0 = tan.cross(nrm0).normalized()
            ang = rs[i].x * side
            ca, sa = math.cos(ang), math.sin(ang)
            nrm = (nrm0 * ca + lat0 * sa).normalized()
            lat = (lat0 * ca - nrm0 * sa).normalized()
            w = max(0.006, ws[i].x)
            h = max(0.005, ts[i].x)
            # Cambered 8-point airfoil cross-section for lush sculpted wave-ear vanes
            rings.append(
                [
                    p + lat * w,
                    p + lat * (w * 0.42) + nrm * (h * 0.85),
                    p + nrm * h,
                    p - lat * (w * 0.42) + nrm * (h * 0.85),
                    p - lat * w,
                    p - lat * (w * 0.38) - nrm * (h * 0.62),
                    p - nrm * (h * 0.78),
                    p + lat * (w * 0.38) - nrm * (h * 0.62),
                ]
            )
        vr = body.loft(
            rings,
            lambda k, _idx: "foam" if k >= int(m * tip_start) else ("ear_hi" if k >= int(m * 0.25) else "ear_base"),
            closed=True,
            cap_start="ear_base",
        )
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.016, "foam")

    # --- Head: athletic sculpted turtle cheeks/chin + curving feathery ocean-wave winged ears ---
    body.tag = "head"
    with mat_slot(body, "body"):
        body.sphere((0.0, -0.106, 0.626), 0.104, 0.084, 0.046, "main", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.102 * side, -0.078, 0.674), 0.066, 0.068, 0.050, "main", segs=10, rings=6)

    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Deep temple anchor inside skull (base_out == 0.0)
            body.sphere((0.118 * side, -0.016, 0.752), 0.058, 0.058, 0.054, "ear_base", segs=10, rings=6)
            # Primary curving ocean-wave upper wing-ear plume (arcs gracefully up, back, and forward-curled at tip!)
            _wave_ear_plume(
                side,
                [
                    V((0.105 * side, -0.012, 0.750)),
                    V((0.228 * side, 0.052, 0.848)),
                    V((0.332 * side, 0.145, 0.945)),
                    V((0.358 * side, 0.215, 1.028)),
                    V((0.312 * side, 0.195, 1.068)),
                ],
                [0.062, 0.104, 0.088, 0.052, 0.012],
                [0.032, 0.038, 0.030, 0.018, 0.008],
                [0.0, 0.10, 0.22, 0.34, 0.42],
                tip_start=0.52,
            )
            # Secondary mid scalloped wave-feather vane
            _wave_ear_plume(
                side,
                [
                    V((0.112 * side, 0.006, 0.735)),
                    V((0.238 * side, 0.086, 0.798)),
                    V((0.342 * side, 0.172, 0.858)),
                    V((0.362 * side, 0.240, 0.885)),
                ],
                [0.056, 0.092, 0.070, 0.012],
                [0.028, 0.032, 0.022, 0.008],
                [0.0, 0.08, 0.16, 0.22],
                tip_start=0.48,
            )
            # Tertiary lower cheek wave-feather curl
            _wave_ear_plume(
                side,
                [
                    V((0.114 * side, 0.016, 0.718)),
                    V((0.216 * side, 0.088, 0.738)),
                    V((0.292 * side, 0.155, 0.758)),
                    V((0.308 * side, 0.205, 0.755)),
                ],
                [0.048, 0.072, 0.052, 0.010],
                [0.024, 0.026, 0.018, 0.007],
                [0.0, 0.06, 0.12, 0.16],
                tip_start=0.46,
            )

    # --- Athletic periwinkle torso + sculpted L/R symmetric beveled amber-cream plastron ---
    body.tag = "body"
    with mat_slot(body, "body"):
        neck_sec = core.Sec(
            [
                (0.550, -0.026, 0.146, 0.132, 0.140),
                (0.610, -0.038, 0.128, 0.114, 0.126),
                (0.668, -0.048, 0.114, 0.102, 0.116),
            ],
            pf=0.92,
            pb=0.98,
        )
        neck_back = core.ring_back_set(18, 3)
        neck_front = core.ring_front_set(18, 2)
        body.loft(
            [neck_sec.ring(z, 18) for z in neck_sec.z],
            lambda k, i: "main_dk" if (k == 0 and i in neck_front) or (i in neck_back) else "main",
            closed=True,
            cap_start="main",
            cap_end="main",
        )

        # Athletic tapered turtle torso (trim hips, proud pectoral chest, subtle waist)
        plas_sec = core.Sec(
            [
                (0.185, -0.006, 0.156, 0.142, 0.132),
                (0.245, -0.014, 0.192, 0.172, 0.154),
                (0.315, -0.022, 0.208, 0.186, 0.166),
                (0.385, -0.028, 0.214, 0.190, 0.172),
                (0.450, -0.030, 0.208, 0.184, 0.168),
                (0.505, -0.028, 0.192, 0.170, 0.158),
                (0.555, -0.026, 0.162, 0.146, 0.142),
                (0.595, -0.026, 0.136, 0.124, 0.128),
            ],
            pf=0.86,
            pb=0.98,
        )
        t_segs = 22
        t_half_w = 5
        plas_spans = [
            (0.185, 0.52),
            (0.245, 0.80),
            (0.315, 0.92),
            (0.385, 0.94),
            (0.450, 0.90),
            (0.505, 0.78),
            (0.555, 0.60),
            (0.595, 0.40),
        ]
        plas_rings = _wt_curved_belly_rings(plas_sec, plas_spans, t_segs, t_half_w)
        plas_set = core.ring_front_set(t_segs, t_half_w)
        plas_back = core.ring_back_set(t_segs, 4)

        def _wt_torso_pal(k: int, i: int) -> str:
            if i in plas_set:
                return "plastron_dk"
            return "main_dk" if i in plas_back else "main"

        body.loft(plas_rings, _wt_torso_pal, closed=True, cap_start="main_dk", cap_end="main")

        # Crisp L/R symmetric 3-tier curved-surface amber-cream plastron scutes (zero z-fighting!)
        def _curved_scute_plate(th_a: float, th_b: float, z_bot: float, z_top: float, pal_top: str, pal_rim: str):
            # Build a curved 4-corner beveled shell directly on plas_sec surface: base sunk -0.008m, face proud +0.011m
            n_u, n_v = 4, 3
            th_mid = 0.5 * (th_a + th_b)
            z_mid = 0.5 * (z_bot + z_top)

            def _grid_pts(grow_val: float, inset_frac: float):
                a0 = th_a + (th_mid - th_a) * inset_frac
                a1 = th_b + (th_mid - th_b) * inset_frac
                zb = z_bot + (z_mid - z_bot) * inset_frac
                zt = z_top + (z_mid - z_top) * inset_frac
                perim = []
                for iu in range(n_u):
                    perim.append((a0 + (a1 - a0) * (iu / n_u), zb))
                for iv in range(n_v):
                    perim.append((a1, zb + (zt - zb) * (iv / n_v)))
                for iu in range(n_u):
                    perim.append((a1 + (a0 - a1) * (iu / n_u), zt))
                for iv in range(n_v):
                    perim.append((a0, zt + (zb - zt) * (iv / n_v)))
                return [plas_sec.pt(th, z, grow=grow_val) for th, z in perim]

            base_ring = _grid_pts(-0.008, 0.0)
            bevel_ring = _grid_pts(0.011, 0.14)
            vr_base = [body.vert(p) for p in base_ring]
            vr_bev = [body.vert(p) for p in bevel_ring]
            n_p = len(base_ring)
            for idx_p in range(n_p):
                nxt_p = (idx_p + 1) % n_p
                body.face((vr_base[idx_p], vr_base[nxt_p], vr_bev[nxt_p], vr_bev[idx_p]), pal_rim)
            ctr_pt = plas_sec.pt(th_mid, z_mid, grow=0.013)
            body.fan(vr_bev, ctr_pt, pal_top, closed=True, flip=False)

        scute_tiers = [
            (0.456, 0.546, 0.045, 0.62),   # upper pectoral scutes
            (0.336, 0.446, 0.045, 0.78),   # mid abdominal scutes
            (0.228, 0.326, 0.045, 0.66),   # lower pelvic scutes
        ]
        for zb, zt, dth_in, dth_out in scute_tiers:
            # +X side (theta from -pi/2 + dth_in to -pi/2 + dth_out) & exact -X mirror
            _curved_scute_plate(-math.pi * 0.5 + dth_in, -math.pi * 0.5 + dth_out, zb, zt, "plastron", "plastron_dk")
            _curved_scute_plate(-math.pi * 0.5 - dth_out, -math.pi * 0.5 - dth_in, zb, zt, "plastron", "plastron_dk")

        # --- Bold mahogany carapace + large sleek dorsal/costal scutes + crisp white shell rim ---
        shell_c = V((0.0, 0.044, 0.402))
        tilt = Euler((math.radians(-6.0), 0.0, 0.0), "XYZ").to_matrix()
        rx_s, rz_s, depth_s = 0.248, 0.246, 0.256
        n_shell = 16
        dome_levels = [
            (0.84, -0.026),
            (1.00, 0.018),
            (0.93, 0.092),
            (0.77, 0.168),
            (0.54, 0.226),
            (0.26, 0.254),
        ]
        dome_rings = [
            [
                shell_c + tilt @ V((rx_s * sc * math.cos(2.0 * math.pi * i / n_shell), dy, rz_s * sc * math.sin(2.0 * math.pi * i / n_shell)))
                for i in range(n_shell)
            ]
            for sc, dy in dome_levels
        ]
        vr_dome = body.loft(
            dome_rings,
            lambda k, _i: "shell_dk" if k == 0 else ("shell_hi" if k >= 3 else "shell"),
            closed=True,
        )
        body.fan(vr_dome[-1], shell_c + tilt @ V((0.0, depth_s + 0.010, 0.0)), "shell_hi")

        def _add_hex_scute(center_pt: Vector, srx: float, srz: float, rot_e: tuple[float, float, float], out_len: float, pk_top: str):
            rot_m = Euler(rot_e, "XYZ").to_matrix()
            out_dir = (rot_m @ V((0.0, 1.0, 0.0))).normalized()
            base_c = center_pt - out_dir * 0.018
            hex_pts = [
                base_c + rot_m @ V((srx * math.cos(a), 0.0, srz * math.sin(a)))
                for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
            ]
            body.bevel_plate(hex_pts, out_dir * (out_len + 0.018), pk_top, "shell_dk", "shell_dk", bevel=0.30)

        _add_hex_scute(V((0.0, 0.242, 0.525)), 0.088, 0.068, (-0.42, 0.0, 0.0), 0.010, "shell_hi")
        _add_hex_scute(V((0.0, 0.296, 0.405)), 0.104, 0.082, (-0.08, 0.0, 0.0), 0.011, "shell_hi")
        _add_hex_scute(V((0.0, 0.248, 0.285)), 0.088, 0.068, (0.46, 0.0, 0.0), 0.010, "shell")
        for side in (1, -1):
            _add_hex_scute(V((0.146 * side, 0.218, 0.468)), 0.076, 0.068, (-0.24, -0.56 * side, 0.0), 0.009, "shell")
            _add_hex_scute(V((0.146 * side, 0.224, 0.340)), 0.076, 0.068, (0.28, -0.56 * side, 0.0), 0.009, "shell")

        # Crisp 6-point chamfered white shell rim collar bridging carapace & torso
        rim_c = V((0.0, 0.028, 0.402))
        rim_rx, rim_rz = 0.244, 0.242
        rw, rd = 0.024, 0.028
        rim_prof = [
            (rw * 0.55, -rd),
            (rw, -rd * 0.35),
            (rw, rd * 0.45),
            (rw * 0.45, rd),
            (-rw * 0.65, rd * 0.70),
            (-rw * 0.75, -rd * 0.55),
        ]
        rim_rings = []
        for i in range(n_shell):
            a = 2.0 * math.pi * i / n_shell
            p_local = V((rim_rx * math.cos(a), 0.0, rim_rz * math.sin(a)))
            out_local = V((math.cos(a) / rim_rx, 0.0, math.sin(a) / rim_rz)).normalized()
            p_world = rim_c + tilt @ p_local
            u_w = (tilt @ out_local).normalized()
            v_w = (tilt @ V((0.0, 1.0, 0.0))).normalized()
            rim_rings.append([p_world + u_w * pu + v_w * pv for pu, pv in rim_prof])
        vr_rim = [[body.vert(p) for p in r] for r in rim_rings]
        n_cross = len(rim_prof)
        for i in range(n_shell):
            ni = (i + 1) % n_shell
            ra, rb = vr_rim[i], vr_rim[ni]
            for j in range(n_cross):
                nj = (j + 1) % n_cross
                body.face((ra[j], rb[j], rb[nj], ra[nj]), "rim")

    # --- Athletic bent-elbow 3-clawed martial turtle arms ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.150 * side, -0.022, 0.502), 0.074, 0.070, 0.068, "main", segs=10, rings=6)
        body.tag = tag
        sh = V((0.140 * side, -0.022, 0.502))
        el = V((0.238 * side, 0.008, 0.442))
        wr = V((0.224 * side, -0.145, 0.390))
        body.limb(
            [(sh, 0.066, 0.064), (el, 0.058, 0.054), (wr, 0.048, 0.044)],
            "main",
            segs=10,
            cap_start="main",
            cap_end="main_hi",
            smooth_path=True,
        )
        fwd_h = V((-0.14 * side, -0.94, -0.28)).normalized()
        up_h = V((0.16 * side, 0.24, 0.96)).normalized()
        side_h = V((0.96 * side, -0.18 * side, -0.12)).normalized()
        body.sculpted_claw_hand(wr, fwd_h, up_h, side_h, 0.046, "main_hi", "claw", fingers=3)

    # --- Sturdy muscular 3-clawed legs grounded at Z=0 ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.126 * side, -0.005, 0.232), 0.098, 0.100, 0.092, "main_dk", segs=10, rings=5)
        body.tag = tag
        hip = V((0.118 * side, -0.005, 0.232))
        knee = V((0.172 * side, -0.052, 0.138))
        ank = V((0.158 * side, -0.014, 0.042))
        body.limb(
            [(hip, 0.092, 0.094), (knee, 0.076, 0.078), (ank, 0.062, 0.066)],
            lambda k, _i: "main" if k <= 3 else "main_dk",
            segs=10,
            cap_start="main_dk",
            cap_end="main",
            smooth_path=True,
        )
        arched_paw(body, 0.158 * side, -0.070, 0.0, 0.128, 0.180, 0.060, "main", pal_claw="claw", claw_count=3, claw_len=0.042, claw_r=0.015, toe_pal="main_hi")

    # --- Dramatic lush frothy ocean-wave curled squirrel tail (deeply anchored at Tail pivot, zero Hit shear!) ---
    body.tag = "body"
    body.sphere((0.0, 0.11, 0.23), 0.088, 0.088, 0.082, "main_dk", segs=10, rings=5)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        tail_ctrl = [
            V((0.0, 0.08, 0.23)),
            V((0.0, 0.24, 0.22)),
            V((0.0, 0.44, 0.30)),
            V((0.0, 0.54, 0.44)),
            V((0.0, 0.51, 0.59)),
            V((0.0, 0.40, 0.66)),
            V((0.0, 0.31, 0.59)),
            V((0.0, 0.34, 0.50)),
            V((0.0, 0.42, 0.51)),
        ]
        tail_rad = [
            (0.080, 0.078),
            (0.128, 0.120),
            (0.172, 0.152),
            (0.176, 0.154),
            (0.150, 0.134),
            (0.114, 0.104),
            (0.076, 0.072),
            (0.048, 0.046),
            (0.022, 0.022),
        ]
        catmull_tube(
            body,
            tail_ctrl,
            tail_rad,
            segs=16,
            samples=3,
            pal_fn=lambda k, i: "foam" if (k >= 9 or i in (1, 2, 3, 4, 5, 6)) else ("ear_hi" if k >= 3 else "ear_base"),
            cap_start="ear_base",
            cap_end="foam",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Harmonious spiraling ocean-wave crest scallops hugging the outer spiral curve
        for c_b, c_m, c_t, wb, wm, th, pk_a, pk_b in (
            (V((0.0, 0.48, 0.36)), V((0.0, 0.64, 0.49)), V((0.0, 0.56, 0.64)), 0.140, 0.148, 0.068, "foam", "ear_hi"),
            (V((0.0, 0.50, 0.54)), V((0.0, 0.54, 0.72)), V((0.0, 0.36, 0.74)), 0.128, 0.136, 0.062, "foam", "ear_hi"),
            (V((0.0, 0.42, 0.64)), V((0.0, 0.32, 0.74)), V((0.0, 0.25, 0.62)), 0.098, 0.104, 0.048, "foam", "ear_hi"),
        ):
            curved_blade(body, c_b, c_m, c_t, wb, wm, th, pk_a, pk_b, up_hint=V((1.0, 0.0, 0.0)))
        # Fluffy lateral ocean-foam scroll plumes flanking the tail sweep
        for side in (1, -1):
            curved_blade(
                body,
                V((0.072 * side, 0.41, 0.32)),
                V((0.168 * side, 0.54, 0.46)),
                V((0.118 * side, 0.48, 0.63)),
                0.108,
                0.120,
                0.052,
                "foam",
                "ear_hi",
                up_hint=V((side * 0.65, 0.55, 0.50)),
            )

    bones = _joe_bones_biped(
        (0.0, 0.01, 0.22),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.12, 0.23),
        (0.0, 0.48, 0.56),
        ((0.140, -0.022, 0.502), (0.224, -0.145, 0.390)),
        ((-0.140, -0.022, 0.502), (-0.224, -0.145, 0.390)),
        ((0.118, -0.005, 0.232), (0.158, -0.070, 0.02)),
        ((-0.118, -0.005, 0.232), (-0.158, -0.070, 0.02)),
        root=(0.0, 0.0, 0.15),
    )
    render_spec = dict(spec, target_z=0.52, ortho_scale=1.66)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #012 Butterfree -- sculpted multi-lobed wings, curved vein ribs, rounded blue hands/feet, curled antennae
# --------------------------------------------------------------------------------------
def build_butterfree_b1a(spec: dict):
    head_c = (0.0, -0.095, 0.685)
    head_r = (0.194, 0.174, 0.162)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "vein": "#1d202d",
            "wing_w": "#fcfdff",
            "wing_tint": "#eef4fd",
            "ant": "#232635",
            "ant_tip": "#161822",
            "body_hi": "#6e64c4",
            "body_dk": "#31296b",
            "hand": "#7dc4f8",
            "hand_hi": "#a8dcff",
            "fang": "#f8f9ff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=18,
        sculpt_rings=10,
        sculpt_protrude=0.009,
    )

    body.tag = "body"
    # Plump velvety royal-indigo thorax & abdomen + smooth neck bridge
    with mat_slot(body, "matte"):
        thorax_sec = core.Sec(
            [
                (0.215, 0.014, 0.132, 0.126, 0.130),
                (0.275, 0.004, 0.198, 0.190, 0.192),
                (0.350, -0.008, 0.236, 0.222, 0.222),
                (0.430, -0.016, 0.228, 0.214, 0.216),
                (0.505, -0.026, 0.188, 0.176, 0.180),
                (0.565, -0.044, 0.138, 0.130, 0.134),
            ],
            pf=0.95,
            pb=1.02,
        )
        t_rings = [thorax_sec.ring(z, 18) for z in thorax_sec.z]
        vr_t = body.loft(
            t_rings,
            lambda k, i: "body_hi" if (k in (2, 3) and i in core.ring_front_set(18, 3)) else "main",
            closed=True,
        )
        body.fan(vr_t[0], V((0.0, 0.018, 0.178)), "main", closed=True, flip=True)
        body.fan(vr_t[-1], V((0.0, -0.056, 0.598)), "main", closed=True, flip=False)
        neck_bridge(body, (0.0, -0.052, 0.585), 0.136, 0.126, head_c, (0.82, 0.80, 0.80), "main", segs=14, head_r=head_r)

        # Cute expressive sky-blue 3-lobed mittens tucked on chest (body-tagged so wing flaps never tear them)
        body.tag = "body"
        for side in (1, -1):
            sh = V((0.144 * side, -0.105, 0.458))
            paw = V((0.104 * side, -0.232, 0.422))
            catmull_tube(
                body,
                [sh, V((0.148 * side, -0.172, 0.440)), paw],
                [(0.046, 0.044), (0.050, 0.046), (0.042, 0.040)],
                segs=10,
                samples=2,
                pal_fn="hand",
                cap_start="main",
                cap_end="hand_hi",
            )
            body.sphere(paw, 0.048, 0.056, 0.044, "hand_hi", segs=10, rings=5)
            for fz in (-0.019, 0.0, 0.019):
                body.sphere(
                    paw + V((-0.028 * side, -0.028, fz)),
                    0.022,
                    0.024,
                    0.014,
                    "hand",
                    segs=8,
                    rings=4,
                )

        # Cute plump big oval light-blue feet seated cleanly inside body-tagged hip sockets
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.102 * side, -0.020, 0.224), 0.064, 0.062, 0.062, "main", segs=10, rings=5)
            body.tag = tag
            hip_f = V((0.102 * side, -0.020, 0.224))
            ank_f = V((0.122 * side, -0.072, 0.142))
            toe_f = V((0.132 * side, -0.124, 0.084))
            catmull_tube(
                body,
                [hip_f, ank_f, toe_f],
                [(0.052, 0.050), (0.058, 0.064), (0.048, 0.054)],
                segs=10,
                samples=2,
                pal_fn="hand",
                cap_start="main",
                cap_end="hand_hi",
            )
            body.sphere(toe_f + V((0.006 * side, -0.016, -0.010)), 0.054, 0.082, 0.048, "hand_hi", segs=10, rings=6)

    # Cute sculpted rounded-conical ivory chin fangs cleanly tucked under Joe's lower lip/jaw seam
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.046 * side, -0.195, 0.592)),
                    V((0.044 * side, -0.224, 0.570)),
                    V((0.038 * side, -0.236, 0.546)),
                ],
                [(0.015, 0.015), (0.013, 0.013), (0.004, 0.004)],
                segs=8,
                samples=2,
                pal_fn="fang",
                cap_start="main",
                cap_end="fang",
            )

    # Sleek sweeping dark antennae deeply seated in skull with teardrop club tips
    with mat_slot(body, "body"):
        for side in (1, -1):
            ant_pts = [
                V((0.054 * side, -0.105, 0.765)),
                V((0.072 * side, -0.156, 0.905)),
                V((0.145 * side, -0.160, 1.075)),
                V((0.252 * side, -0.120, 1.205)),
                V((0.322 * side, -0.078, 1.250)),
            ]
            catmull_tube(
                body,
                ant_pts,
                [(0.018, 0.018), (0.012, 0.012), (0.010, 0.010), (0.012, 0.012), (0.020, 0.018)],
                segs=8,
                samples=3,
                pal_fn="ant",
                cap_start="main",
                cap_end="ant_tip",
            )
            club_base = ant_pts[-2].lerp(ant_pts[-1], 0.55)
            club_tip = ant_pts[-1] + V((0.026 * side, 0.016, 0.016))
            catmull_tube(
                body,
                [club_base, ant_pts[-1], club_tip],
                [(0.013, 0.013), (0.024, 0.022), (0.007, 0.007)],
                segs=8,
                samples=2,
                pal_fn="ant_tip",
                cap_start="ant",
                cap_end="ant_tip",
            )

    # Sweeping scalloped snowy-white butterfly wings with proud 8-sided dark-charcoal vein webbing (0.0075m membrane, zero clipping!)
    def _wing_pt(side: int, x: float, z: float, y_shift: float = 0.0) -> Vector:
        y = 0.048 + max(0.0, x - 0.05) * 0.24 + (max(0.0, x - 0.35) ** 2) * 0.06 - max(0.0, z - 0.65) * 0.04 + y_shift
        return V((x * side, y, z))

    def _closed_vein_loop_8(pts: list[Vector], r_xz_fn, r_y: float = 0.0105):
        n = len(pts)
        rings = []
        for i in range(n):
            p_prev = pts[(i - 1) % n]
            p_curr = pts[i]
            p_next = pts[(i + 1) % n]
            tan = (p_next - p_prev).normalized()
            n_y = V((0.0, 1.0, 0.0))
            in_dir = tan.cross(n_y)
            if in_dir.length < 1e-4:
                in_dir = V((1.0, 0.0, 0.0))
            in_dir.normalize()
            nrm = in_dir.cross(tan).normalized()
            rx = r_xz_fn(i)
            rings.append(core.axis_ring(p_curr, in_dir, nrm, rx, r_y, 8))
        body.loft(rings + [rings[0]], "vein", closed=True)

    def _vein_rib_8(ctrl: list[Vector], radii=0.0095, r_y: float = 0.0095):
        if isinstance(radii, (int, float)):
            rad_list = [(float(radii), r_y)] * len(ctrl)
        else:
            rad_list = [(float(r), r_y) for r in radii]
        catmull_tube(
            body,
            ctrl,
            rad_list,
            segs=8,
            samples=2,
            pal_fn="vein",
            cap_start="vein",
            cap_end="vein",
            up_hint=V((0.0, 1.0, 0.0)),
        )

    def _wing_membrane(side: int, c_pts: list[Vector], root_pt: Vector):
        # Slim 0.0075m (+/-0.00375m) snowy-white faceted membrane so proud 8-sided spars (+/-0.0095m) NEVER clip!
        pts = c_pts if side == 1 else c_pts[::-1]
        half_t = 0.00375
        mid_pts = [root_pt.lerp(p, 0.62) for p in pts]
        in_pts = [root_pt.lerp(p, 0.24) for p in pts]
        in_f = [p + V((0.0, -half_t, 0.0)) for p in in_pts]
        mid_f = [p + V((0.0, -half_t, 0.0)) for p in mid_pts]
        out_f = [p + V((0.0, -half_t, 0.0)) for p in pts]
        out_b = [p + V((0.0, half_t, 0.0)) for p in pts]
        mid_b = [p + V((0.0, half_t, 0.0)) for p in mid_pts]
        in_b = [p + V((0.0, half_t, 0.0)) for p in in_pts]

        vr = body.loft(
            [in_f, mid_f, out_f, out_b, mid_b, in_b],
            lambda k, _i: "wing_tint" if k in (0, 4) else "wing_w",
            closed=True,
        )
        body.fan(vr[0], root_pt + V((0.0, -half_t, 0.0)), "wing_tint", closed=True, flip=True)
        body.fan(vr[-1], root_pt + V((0.0, half_t, 0.0)), "wing_tint", closed=True, flip=False)

    def _smooth_wing_pts(pts_2d: list[tuple[float, float]], corner_indices: set[int]) -> list[tuple[float, float]]:
        # Subdivide segments between corner_indices smoothly using quadratic midpoints so wing silhouette sweeps organically
        out = []
        n = len(pts_2d)
        for i in range(n):
            p0 = pts_2d[(i - 1) % n]
            p1 = pts_2d[i]
            p2 = pts_2d[(i + 1) % n]
            if i in corner_indices:
                out.append(p1)
            else:
                q_in = (0.75 * p1[0] + 0.25 * p0[0], 0.75 * p1[1] + 0.25 * p0[1])
                q_out = (0.75 * p1[0] + 0.25 * p2[0], 0.75 * p1[1] + 0.25 * p2[1])
                out.append(q_in)
                out.append(q_out)
        return out

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.100 * side, 0.072, 0.470), 0.054, 0.050, 0.054, "main", segs=8, rings=5)
            body.sphere((0.100 * side, 0.088, 0.375), 0.048, 0.046, 0.048, "main", segs=8, rings=5)
            body.tag = tag

            # --- HUGE SWEEPING SNOWY-WHITE SCALLOPED UPPER FOREWING ---
            fw_root = _wing_pt(side, 0.065, 0.475)
            body.sphere(fw_root, 0.038, 0.034, 0.038, "main", segs=8, rings=4)
            fw_ctrl = [
                (0.065, 0.520),   # 0: root top
                (0.310, 0.845),   # 1: costal rise
                (0.580, 1.115),   # 2: upper costal arch
                (0.875, 1.265),   # 3: rounded apex peak
                (1.065, 1.185),   # 4: outer upper lobe tip (vein)
                (1.060, 1.055),   # 5: scallop 1 notch
                (1.125, 0.935),   # 6: outer lobe 2 tip (vein)
                (1.045, 0.805),   # 7: scallop 2 notch
                (1.055, 0.685),   # 8: outer lobe 3 tip (vein)
                (0.945, 0.575),   # 9: scallop 3 notch
                (0.905, 0.480),   # 10: lower outer lobe tip (vein)
                (0.760, 0.415),   # 11: lower outer corner
                (0.495, 0.375),   # 12: inner lower margin
                (0.240, 0.388),   # 13: inner root return
                (0.065, 0.430),   # 14: root bottom
            ]
            fw_2d_sm = _smooth_wing_pts(fw_ctrl, {0, 4, 5, 6, 7, 8, 9, 10, 14})
            fw_pts = [_wing_pt(side, x, z) for x, z in fw_2d_sm]
            fw_raw = [_wing_pt(side, x, z) for x, z in fw_ctrl]
            _wing_membrane(side, fw_pts, fw_root)
            _closed_vein_loop_8(
                fw_pts,
                lambda idx: 0.022 if 6 <= idx <= 15 else 0.014,
                r_y=0.0105,
            )

            # Iconic Gen-1 Butterfree forewing discal cell, upper costal arch & crisp radiating 8-sided veins
            dc_top = fw_root.lerp(fw_raw[3], 0.46) + V((0.0, 0.0, 0.025))
            dc_mid = fw_root.lerp(fw_raw[6], 0.46)
            dc_bot = fw_root.lerp(fw_raw[10], 0.44) - V((0.0, 0.0, 0.012))
            _vein_rib_8([fw_root, dc_top, fw_raw[3]], radii=0.0105)
            _vein_rib_8([fw_root, dc_bot, fw_raw[10]], radii=0.0105)
            _vein_rib_8([dc_top, dc_mid, dc_bot], radii=0.010)
            _vein_rib_8([dc_top, fw_raw[4]], radii=0.010)
            _vein_rib_8([dc_mid, fw_raw[6]], radii=0.0105)
            _vein_rib_8([dc_mid, fw_raw[8]], radii=0.010)
            _vein_rib_8([fw_root, fw_root.lerp(fw_raw[11], 0.50), fw_raw[11]], radii=0.0095)
            _vein_rib_8([fw_root, fw_root.lerp(fw_raw[12], 0.52), fw_raw[12]], radii=0.0090)

            # Crisp upper costal cell arch & delicate apical cell divider
            arch_a = fw_root.lerp(fw_raw[1], 0.42)
            arch_b = fw_root.lerp(fw_raw[2], 0.78) + V((0.0, 0.0, 0.044))
            arch_c = dc_top.lerp(fw_raw[4], 0.42)
            _vein_rib_8([arch_a, arch_b, arch_c], radii=(0.010, 0.015, 0.010), r_y=0.0105)
            _vein_rib_8([dc_top.lerp(fw_raw[4], 0.58), dc_mid.lerp(fw_raw[6], 0.58), dc_mid.lerp(fw_raw[8], 0.56)], radii=0.009)

            # Delicate scalloped margin corner accents at outer notches
            for m_idx in (4, 6, 8, 10):
                in_d = (fw_root - fw_raw[m_idx]).normalized()
                _vein_rib_8(
                    [fw_raw[m_idx], fw_raw[m_idx] + in_d * 0.036],
                    radii=(0.015, 0.0075),
                    r_y=0.0105,
                )

            # --- BROAD SCALLOPED SNOWY-WHITE LOWER HINDWING (cleanly offset +0.034m in Y) ---
            hw_root = _wing_pt(side, 0.065, 0.375, y_shift=0.034)
            hw_ctrl = [
                (0.065, 0.405),   # 0: root top
                (0.410, 0.395),   # 1: upper edge
                (0.735, 0.315),   # 2: outer lobe 1 tip
                (0.805, 0.215),   # 3: scallop notch
                (0.835, 0.140),   # 4: outer lobe 2 tip
                (0.715, 0.065),   # 5: lower lobe 3 tip
                (0.525, 0.042),   # 6: bottom lobe tip
                (0.345, 0.085),   # 7: inner notch
                (0.205, 0.155),   # 8: inner return
                (0.065, 0.255),   # 9: root bottom
            ]
            hw_2d_sm = _smooth_wing_pts(hw_ctrl, {0, 2, 3, 4, 5, 6, 9})
            hw_pts = [_wing_pt(side, x, z, y_shift=0.034) for x, z in hw_2d_sm]
            hw_raw = [_wing_pt(side, x, z, y_shift=0.034) for x, z in hw_ctrl]
            _wing_membrane(side, hw_pts, hw_root)
            _closed_vein_loop_8(
                hw_pts,
                lambda idx: 0.018 if 4 <= idx <= 10 else 0.013,
                r_y=0.010,
            )
            hc_1 = hw_root.lerp(hw_raw[1], 0.52)
            hc_2 = hw_root.lerp(hw_raw[4], 0.50)
            hc_3 = hw_root.lerp(hw_raw[6], 0.50)
            _vein_rib_8([hw_root, hc_1, hw_raw[1]], radii=0.0095, r_y=0.0095)
            _vein_rib_8([hw_root, hc_3, hw_raw[6]], radii=0.0095, r_y=0.0095)
            _vein_rib_8([hc_1, hc_2, hc_3], radii=0.0095, r_y=0.0095)
            _vein_rib_8([hc_1, hw_raw[2]], radii=0.0095, r_y=0.0095)
            _vein_rib_8([hc_2, hw_raw[4]], radii=0.010, r_y=0.0095)
            _vein_rib_8([hc_2, hw_raw[5]], radii=0.0095, r_y=0.0095)
            _vein_rib_8([hw_root, hw_root.lerp(hw_raw[7], 0.5), hw_raw[7]], radii=0.009, r_y=0.0095)
            for m_idx in (2, 4, 5, 6):
                in_d = (hw_root - hw_raw[m_idx]).normalized()
                _vein_rib_8(
                    [hw_raw[m_idx], hw_raw[m_idx] + in_d * 0.028],
                    radii=(0.014, 0.007),
                    r_y=0.010,
                )

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.34),
        (0.0, -0.02, 0.58),
        head_c,
        head_r,
        (0.0, 0.14, 0.32),
        (0.0, 0.24, 0.28),
        ((0.10, 0.07, 0.475), (0.92, 0.28, 0.92)),
        ((-0.10, 0.07, 0.475), (-0.92, 0.28, 0.92)),
        ((0.102, -0.020, 0.224), (0.132, -0.124, 0.070)),
        ((-0.102, -0.020, 0.224), (-0.132, -0.124, 0.070)),
        root=(0.0, 0.0, 0.22),
    )
    render_spec = dict(spec, target_z=0.58, ortho_scale=2.28)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.22)


# --------------------------------------------------------------------------------------
# #014 Kakuna -- sleek tall narrow tapered golden-yellow chrysalis, folded wing-collar necktie seams
# --------------------------------------------------------------------------------------
def build_kakuna_b1a(spec: dict):
    flush_c = (0.0, -0.068, 0.822)
    flush_r = (0.172, 0.164, 0.138)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crease": "#5a3c0c",
            "ochre_dk": "#8c6115",
            "gold_mid": "#e2b432",
            "gold_hi": "#fbe582",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="head",
        flush_rim="ochre_dk",
        flush_rim_width=0.010,
        flush_protrude=0.015,
    )

    # 28-vertex angular shield-cocoon cross-section (symmetric L/R, idx 0 at -Y front prow, idx 14 at +Y dorsal spine)
    pupa_shape = [
        (0.00, -1.08),   # 0: front prow ridge (-Y)
        (0.20, -1.04),   # 1: front-right inner bevel
        (0.40, -0.94),   # 2: front-right visor bevel
        (0.60, -0.78),   # 3: right cheek armor facet
        (0.78, -0.58),   # 4: right front-shoulder shield
        (0.92, -0.34),   # 5: right front-flank rib
        (1.02, -0.10),   # 6: right lateral rib
        (1.04, 0.14),    # 7: right armored lateral ridge
        (0.96, 0.38),    # 8: right rear-flank slope
        (0.80, 0.62),    # 9: right back bevel
        (0.58, 0.82),    # 10: right dorsal slope
        (0.36, 0.98),    # 11: right dorsal bevel
        (0.18, 1.08),    # 12: right dorsal keel bevel
        (0.08, 1.14),    # 13: right dorsal keel
        (0.00, 1.18),    # 14: sharp dorsal spine keel (+Y)
        (-0.08, 1.14),   # 15: left dorsal keel
        (-0.18, 1.08),   # 16: left dorsal keel bevel
        (-0.36, 0.98),   # 17: left dorsal bevel
        (-0.58, 0.82),   # 18: left dorsal slope
        (-0.80, 0.62),   # 19: left back bevel
        (-0.96, 0.38),   # 20: left rear-flank slope
        (-1.04, 0.14),   # 21: left armored lateral ridge
        (-1.02, -0.10),  # 22: left lateral rib
        (-0.92, -0.34),  # 23: left front-flank rib
        (-0.78, -0.58),  # 24: left front-shoulder shield
        (-0.60, -0.78),  # 25: left cheek armor facet
        (-0.40, -0.94),  # 26: front-left visor bevel
        (-0.20, -1.04),  # 27: front-left inner bevel
    ]
    n_p = len(pupa_shape)

    with mat_slot(body, "matte"):
        # 1) Sleek, taller, narrower tapered golden-yellow chrysalis with subtle Gen-1 S-curve and 5 stepped segments
        stations = [
            # Sleek tapered grounded tip (z >= 0.004)
            ((0.0, 0.032, 0.004), (0.012, 0.012), "ochre_dk"),
            ((0.0, 0.026, 0.068), (0.046, 0.044), "gold_mid"),
            ((0.0, 0.020, 0.122), (0.074, 0.070), "gold_mid"),
            # Stepped abdomen overlap 1
            ((0.0, 0.018, 0.130), (0.064, 0.060), "crease"),
            ((0.0, 0.016, 0.142), (0.088, 0.082), "gold_hi"),
            ((0.0, 0.008, 0.214), (0.114, 0.106), "gold_mid"),
            # Stepped abdomen overlap 2
            ((0.0, 0.006, 0.222), (0.102, 0.094), "crease"),
            ((0.0, 0.004, 0.234), (0.128, 0.116), "gold_hi"),
            ((0.0, -0.006, 0.308), (0.152, 0.138), "gold_mid"),
            # Stepped abdomen overlap 3
            ((0.0, -0.008, 0.316), (0.138, 0.126), "crease"),
            ((0.0, -0.010, 0.328), (0.166, 0.148), "gold_hi"),
            ((0.0, -0.020, 0.408), (0.186, 0.164), "gold_mid"),
            # Stepped abdomen overlap 4
            ((0.0, -0.022, 0.416), (0.172, 0.152), "crease"),
            ((0.0, -0.024, 0.428), (0.196, 0.172), "gold_hi"),
            ((0.0, -0.032, 0.515), (0.208, 0.180), "gold_mid"),
            # Sleek narrow upper thorax & shoulder shield
            ((0.0, -0.038, 0.605), (0.214, 0.182), "gold_mid"),
            ((0.0, -0.042, 0.658), (0.208, 0.176), "gold_mid"),
            # Crisp recessed collar/neck seam beneath helm
            ((0.0, -0.046, 0.680), (0.180, 0.156), "crease"),
            ((0.0, -0.050, 0.706), (0.186, 0.160), "ochre_dk"),
            # Sleek faceted helm framing Joe's face flush (cleanly clear of chin)
            ((0.0, -0.054, 0.748), (0.198, 0.166), "gold_mid"),
            ((0.0, -0.058, 0.822), (0.196, 0.164), "gold_mid"),
            ((0.0, -0.052, 0.902), (0.178, 0.152), "gold_mid"),
            ((0.0, -0.044, 0.955), (0.152, 0.132), "gold_mid"),
            # Upper helmet step & sleek tapered point (cleanly above V-brow)
            ((0.0, -0.040, 0.976), (0.134, 0.118), "crease"),
            ((0.0, -0.038, 0.992), (0.132, 0.116), "gold_hi"),
            ((0.0, -0.030, 1.055), (0.092, 0.086), "gold_mid"),
            ((0.0, -0.024, 1.118), (0.046, 0.044), "gold_hi"),
            ((0.0, -0.018, 1.182), (0.010, 0.010), "gold_hi"),
        ]
        rings = []
        for (cx, cy, cz), (rx, ry), _ in stations:
            visor_t = max(0.0, 1.0 - abs(cz - flush_c[2]) / 0.125)
            ring = []
            for idx_p, (ax, ay) in enumerate(pupa_shape):
                ay_eff = ay * (1.0 - 0.16 * visor_t) if (visor_t > 0.0 and ay < -0.35) else ay
                ax_eff = ax * 1.04 if idx_p in (6, 7, 21, 22) else ax
                ring.append(V((cx + rx * ax_eff, cy + ry * ay_eff, cz)))
            rings.append(ring)

        body.tag = "body"
        vr = [[body.vert(p) for p in ring] for ring in rings]

        for k in range(len(vr) - 1):
            b1 = stations[k][2]
            b2 = stations[k + 1][2]
            for i in range(n_p):
                j = (i + 1) % n_p
                d = core.ring_sym_dist(i, n_p)
                if b2 == "crease" or (b1 == "crease" and b2 == "crease"):
                    nm = "crease"
                elif b2 == "ochre_dk" or d in (7, 8, 9, 10, 11):
                    nm = "ochre_dk"
                elif b2 == "gold_hi" or d <= 1 or d >= 12:
                    nm = "gold_hi"
                else:
                    nm = "gold_mid"
                body.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
        body.face(vr[0][::-1], "ochre_dk")
        body.face(vr[-1], "gold_hi")

        # 2) Sleek dorsal helmet keel + flush chiseled V-brow visor & cheek armor bevels framing Joe's face
        body.tag = "head"
        tube(
            body,
            [
                V((0.0, -0.014, 1.162)),
                V((0.0, 0.056, 1.062)),
                V((0.0, 0.118, 0.942)),
                V((0.0, 0.132, 0.805)),
                V((0.0, 0.118, 0.695)),
            ],
            [(0.012, 0.014), (0.022, 0.020), (0.026, 0.024), (0.022, 0.020), (0.015, 0.014)],
            segs=6,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal="gold_hi",
            cs="gold_hi",
            ce="ochre_dk",
        )

        # Crisp strictly L/R-symmetric angular V-brow hood ridge seated flush into helmet visor
        brow_rings = []
        brow_us = (-1.0, -0.78, -0.54, -0.30, -0.10, 0.0, 0.10, 0.30, 0.54, 0.78, 1.0)
        hood_prof = [
            (0.748, -0.054, 0.198, 0.166),
            (0.822, -0.058, 0.196, 0.164),
            (0.902, -0.052, 0.178, 0.152),
            (0.955, -0.044, 0.152, 0.132),
        ]
        for u in brow_us:
            cz = 0.916 - 0.008 * (1.0 - abs(u)) - 0.056 * (u * u)
            for a_h, b_h in zip(hood_prof[:-1], hood_prof[1:]):
                if a_h[0] <= cz <= b_h[0]:
                    t_h = (cz - a_h[0]) / max(1e-6, b_h[0] - a_h[0])
                    cy_h = a_h[1] + (b_h[1] - a_h[1]) * t_h
                    rx_h = a_h[2] + (b_h[2] - a_h[2]) * t_h
                    ry_h = a_h[3] + (b_h[3] - a_h[3]) * t_h
                    break
            else:
                _, cy_h, rx_h, ry_h = hood_prof[-1]
            ang_b = u * math.radians(34.0)
            px = rx_h * math.sin(ang_b)
            py = cy_h - ry_h * math.cos(ang_b)
            p_surf = V((px, py, cz))
            nrm = V((math.sin(ang_b) / rx_h, -math.cos(ang_b) / ry_h, 0.0)).normalized()
            arc_up = V((px * 0.35, nrm.y * 0.18, 1.0)).normalized()
            taper = math.cos(u * math.pi * 0.5) ** 1.05
            hw = 0.017 * (0.20 + 0.80 * taper)
            proud = 0.016 * taper - 0.014 * (1.0 - taper)
            deep = 0.044
            brow_rings.append([
                p_surf + nrm * proud,
                p_surf + nrm * (proud * 0.25) + arc_up * hw,
                p_surf - nrm * deep + arc_up * (hw * 0.75),
                p_surf - nrm * deep - arc_up * (hw * 0.75),
                p_surf + nrm * (proud * 0.25) - arc_up * hw,
            ])
        body.loft(
            brow_rings,
            lambda _k, i: "gold_hi" if i in (0, 4) else ("ochre_dk" if i in (2, 3) else "gold_mid"),
            closed=True,
            cap_start="ochre_dk",
            cap_end="ochre_dk",
        )

        # Crisp L/R lateral cheek-armor bevels cleanly framing Joe's face window
        for side in (1, -1):
            cheek_pts = [
                V((0.148 * side, -0.145, 0.742)),
                V((0.194 * side, -0.095, 0.778)),
                V((0.188 * side, -0.088, 0.862)),
                V((0.144 * side, -0.125, 0.896)),
            ]
            body.bevel_plate(
                cheek_pts,
                V((-0.032 * side, 0.044, 0.0)),
                "gold_hi",
                "ochre_dk",
                "crease",
                bevel=0.22,
            )

        # 3) Sleek flush folded wing-collar necktie seams hugging the upper chest (ZERO hollow air gaps)
        body.tag = "body"
        collar_shape = [
            (0.00, 1.05),    # 0: crisp outer lapel ridge (-Y)
            (0.84, 0.40),    # 1: upper collar bevel
            (0.92, -0.48),   # 2: back bevel seated deep in shell
            (0.00, -1.05),   # 3: inner spine seated deep in shell
            (-0.92, -0.48),  # 4: lower back bevel
            (-0.84, 0.40),   # 5: lower collar bevel
        ]
        for side in (1, -1):
            # Angled V-collar flap hugging shoulders & dipping cleanly to center sternum V-point
            tube(
                body,
                [
                    V((0.168 * side, 0.012, 0.688)),
                    V((0.196 * side, -0.084, 0.670)),
                    V((0.164 * side, -0.162, 0.632)),
                    V((0.084 * side, -0.214, 0.596)),
                    V((0.014 * side, -0.228, 0.576)),
                ],
                [
                    (0.028, 0.020),
                    (0.036, 0.024),
                    (0.038, 0.024),
                    (0.032, 0.022),
                    (0.022, 0.016),
                ],
                samples=2,
                ventral=(0.0, -1.0, 0.28),
                pal=lambda _t, i: "gold_hi" if i in (0, 5) else ("crease" if i in (2, 3) else "gold_mid"),
                cs="ochre_dk",
                ce="gold_hi",
                shape=collar_shape,
                smooth=False,
            )
            # Crisp dark-ochre engraved collar fold seam hugging just beneath the V-collar edge
            tube(
                body,
                [
                    V((0.184 * side, -0.082, 0.646)),
                    V((0.152 * side, -0.156, 0.610)),
                    V((0.076 * side, -0.204, 0.576)),
                    V((0.012 * side, -0.216, 0.556)),
                ],
                [(0.011, 0.010), (0.012, 0.011), (0.011, 0.010), (0.009, 0.008)],
                segs=6,
                samples=2,
                ventral=(0.0, -1.0, 0.20),
                pal="crease",
                cs="crease",
                ce="crease",
                smooth=False,
            )

        # Sleek tight-hugging folded scythe-wing arm armor flush against chest (zero air gaps under elbows)
        arm_shape = [
            (0.00, 1.10),    # 0: crisp front wing keel (-Y)
            (0.72, 0.36),    # 1: upper wing bevel
            (0.88, -0.45),   # 2: rear wing bevel seated deep in chest
            (0.00, -1.10),   # 3: inner spine seated deep in torso
            (-0.88, -0.45),  # 4: lower inner bevel
            (-0.72, 0.36),   # 5: lower front wing bevel
        ]
        for side in (1, -1):
            body.sphere((0.172 * side, -0.078, 0.588), 0.046, 0.044, 0.050, "gold_mid", segs=8, rings=5)
            arm_ctrl = [
                V((0.166 * side, -0.074, 0.590)),   # shoulder deep in collar
                V((0.188 * side, -0.122, 0.534)),   # tight sleek flush elbow
                V((0.166 * side, -0.168, 0.480)),   # mid-wing crease
                V((0.108 * side, -0.204, 0.428)),   # folded chest wing blade
                V((0.042 * side, -0.214, 0.376)),   # crossing toward center necktie
                V((0.012 * side, -0.198, 0.348)),   # tucked into central necktie seam
            ]
            arm_rads = [
                (0.034, 0.028),
                (0.040, 0.032),
                (0.038, 0.030),
                (0.032, 0.026),
                (0.022, 0.018),
                (0.010, 0.010),
            ]
            tube(
                body,
                arm_ctrl,
                arm_rads,
                samples=1,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda _t, i: "gold_hi" if i in (0, 5) else ("crease" if i in (2, 3) else "gold_mid"),
                cs="ochre_dk",
                ce="crease",
                shape=arm_shape,
                smooth=False,
            )

        # Crisp diamond-beveled central necktie carapace plate + dark-ochre vertical necktie seam
        tie_rings = [
            [
                V((0.000, -0.252, 0.625)),
                V((0.036, -0.240, 0.625)),
                V((0.028, -0.194, 0.625)),
                V((-0.028, -0.194, 0.625)),
                V((-0.036, -0.240, 0.625)),
            ],
            [
                V((0.000, -0.264, 0.542)),
                V((0.048, -0.248, 0.542)),
                V((0.036, -0.192, 0.542)),
                V((-0.036, -0.192, 0.542)),
                V((-0.048, -0.248, 0.542)),
            ],
            [
                V((0.000, -0.256, 0.448)),
                V((0.044, -0.242, 0.448)),
                V((0.034, -0.186, 0.448)),
                V((-0.034, -0.186, 0.448)),
                V((-0.044, -0.242, 0.448)),
            ],
            [
                V((0.000, -0.232, 0.362)),
                V((0.028, -0.220, 0.362)),
                V((0.022, -0.174, 0.362)),
                V((-0.022, -0.174, 0.362)),
                V((-0.028, -0.220, 0.362)),
            ],
            [
                V((0.000, -0.204, 0.312)),
                V((0.012, -0.196, 0.312)),
                V((0.010, -0.162, 0.312)),
                V((-0.010, -0.162, 0.312)),
                V((-0.012, -0.196, 0.312)),
            ],
        ]
        body.loft(
            tie_rings,
            lambda _k, i: "gold_hi" if i in (0, 4) else ("crease" if i in (1, 3) else "ochre_dk"),
            closed=True,
            cap_start="ochre_dk",
            cap_end="gold_hi",
        )
        # Central dark-ochre necktie seam rib running down the chest diamond
        tube(
            body,
            [
                V((0.0, -0.246, 0.618)),
                V((0.0, -0.262, 0.540)),
                V((0.0, -0.254, 0.448)),
                V((0.0, -0.224, 0.352)),
            ],
            [(0.008, 0.008), (0.010, 0.009), (0.009, 0.008), (0.006, 0.006)],
            segs=6,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal="crease",
            cs="crease",
            ce="crease",
            smooth=False,
        )

    bones = [
        ("Root", None, (0.0, 0.00, 0.02), (0.0, -0.02, 0.28)),
        ("Body", "Root", (0.0, -0.02, 0.28), (0.0, -0.05, 0.68)),
        ("Head", "Body", (0.0, -0.05, 0.68), (0.0, -0.02, 1.12)),
        ("Tail", "Root", (0.0, 0.01, 0.14), (0.0, 0.03, 0.01)),
        ("Arm.L", "Body", (0.16, -0.07, 0.58), (0.20, -0.15, 0.50)),
        ("Arm.R", "Body", (-0.16, -0.07, 0.58), (-0.20, -0.15, 0.50)),
        ("Leg.L", "Root", (0.07, -0.01, 0.18), (0.07, 0.01, 0.02)),
        ("Leg.R", "Root", (-0.07, -0.01, 0.18), (-0.07, 0.01, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
        hover_z=0.0,
        weight_overrides={
            "body": lambda co: {"Body": 1.0 - core.smooth(0.64, 0.72, co.z), "Head": core.smooth(0.64, 0.72, co.z)},
        },
    )


def build_beedrill_b1a(spec: dict):
    head_c = (0.0, -0.10, 0.75)
    head_r = (0.168, 0.158, 0.150)
    rich_spec = dict(
        spec,
        palette={
            **spec.get("palette", {}),
            "main": "#f6c822",
            "hi": "#ffe458",
            "dark": "#1b1d24",
        },
    )
    col, mat_pal, body, pal = setup_late_creature(
        rich_spec,
        pal_extra={
            "vein": "#222633",
            "wing_w": "#f3f8fe",
            "wing_tint": "#dce8f8",
            "lance": "#e8eef5",
            "lance_hi": "#ffffff",
            "lance_rib": "#b8c6d8",
            "ant": "#1d202c",
            "thorax_hi": "#2d303c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Rich bright-yellow insect thorax with sleek dark chitin waist petiole
        tx_ctrl = [
            V((0.0, 0.042, 0.375)),
            V((0.0, 0.015, 0.440)),
            V((0.0, -0.016, 0.518)),
            V((0.0, -0.048, 0.605)),
        ]
        tx_rad = [(0.064, 0.064), (0.132, 0.124), (0.156, 0.142), (0.104, 0.098)]
        tube(
            body,
            tx_ctrl,
            tx_rad,
            segs=18,
            samples=4,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, _i: "dark" if t < 0.16 else "main",
            cs="dark",
            ce="main",
        )
        # Bright-yellow dorsal thoracic pronotum shield & dark petiole waist joint
        body.sphere((0.0, 0.022, 0.518), 0.122, 0.118, 0.100, "main", segs=14, rings=7)
        body.sphere((0.0, 0.045, 0.375), 0.060, 0.060, 0.052, "dark", segs=12, rings=6)
        neck_bridge(body, (0.0, -0.055, 0.605), 0.090, 0.086, head_c, (0.8, 0.8, 0.8), "main", segs=14, head_r=head_r)

        # Sleek arched bright-yellow-and-black striped wasp abdomen + sharp venomous stinger
        ab_ctrl = [
            V((0.0, 0.048, 0.375)),
            V((0.0, 0.175, 0.338)),
            V((0.0, 0.335, 0.258)),
            V((0.0, 0.468, 0.162)),
            V((0.0, 0.542, 0.108)),
        ]
        ab_rad = [
            (0.066, 0.066),
            (0.164, 0.158),
            (0.184, 0.176),
            (0.132, 0.126),
            (0.052, 0.052),
        ]
        tube(
            body,
            ab_ctrl,
            ab_rad,
            segs=20,
            samples=5,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, _i: "dark" if (0.28 < t < 0.40 or 0.56 < t < 0.68 or t > 0.88) else "main",
            cs="main",
            ce="dark",
        )
        # Sharp venomous gleaming silver-metallic wasp stinger
        body.sphere((0.0, 0.525, 0.118), 0.056, 0.054, 0.054, "main", segs=12, rings=6)
        body.sphere((0.0, 0.542, 0.108), 0.042, 0.042, 0.042, "dark", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            body.cone((0.0, 0.525, 0.118), (0.0, 0.755, -0.005), 0.046, "lance", segs=12, r_tip=0.002)

    # Curved black antennae deeply seated inside skull
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            ant_pts = [
                V((0.048 * side, -0.102, 0.790)),
                V((0.090 * side, -0.155, 0.962)),
                V((0.145 * side, -0.125, 1.045)),
                V((0.238 * side, -0.020, 1.040)),
                V((0.308 * side, 0.100, 0.975)),
            ]
            catmull_tube(
                body,
                ant_pts,
                [(0.019, 0.019), (0.016, 0.016), (0.015, 0.015), (0.012, 0.012), (0.007, 0.007)],
                segs=8,
                samples=3,
                pal_fn="ant",
                cap_start="main",
                cap_end="ant",
            )
            body.sphere(ant_pts[2], 0.019, 0.019, 0.019, "thorax_hi", segs=8, rings=4)

    # Articulated jet-black forearms wielding twin giant gleaming silver lance-drills angled forward-and-outward
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V((0.134 * side, -0.022, 0.525))
        body.sphere(sh, 0.060, 0.058, 0.058, "thorax_hi", segs=10, rings=5)
        body.tag = tag
        el = V((0.228 * side, -0.058, 0.492))
        wr = V((0.268 * side, -0.162, 0.456))
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.034, 0.034), (0.030, 0.030), (0.042, 0.042)],
            segs=10,
            samples=3,
            pal_fn="dark",
            cap_start="dark",
            cap_end="dark",
        )
        body.sphere(el, 0.036, 0.036, 0.036, "thorax_hi", segs=8, rings=4)
        body.sphere(wr, 0.050, 0.050, 0.050, "dark", segs=10, rings=5)

        # Twin giant gleaming silver lance-drills angled slightly forward-and-outward so they read in BOTH front & 3/4 views
        lance_dir = V((0.26 * side, -0.40, -0.10)).normalized()
        l_base = wr - lance_dir * 0.024
        l_len = 0.68
        l_fracs = (0.0, 0.055, 0.105, 0.145, 0.24, 0.38, 0.54, 0.72, 0.87, 1.0)
        l_pts = [l_base + lance_dir * (l_len * f) for f in l_fracs]
        l_rads = [
            (0.046, 0.046),
            (0.084, 0.084),
            (0.092, 0.092),
            (0.078, 0.078),
            (0.082, 0.082),
            (0.064, 0.064),
            (0.046, 0.046),
            (0.027, 0.027),
            (0.011, 0.011),
            (0.002, 0.002),
        ]
        with mat_slot(body, "gloss"):
            rib_parity = 0 if side == 1 else 1
            tube(
                body,
                l_pts,
                l_rads,
                segs=12,
                samples=1,
                pal=lambda t, i, rp=rib_parity: "dark" if t < 0.06 else ("lance_rib" if (0.14 <= t < 0.88 and i % 2 == rp) else "lance"),
                cs="dark",
                ce="lance_hi",
                smooth=False,
            )

    # Slender articulated black insect legs with crisp joint articulation & tarsus tips
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_l = V((0.092 * side, 0.024, 0.395))
        body.sphere(hip_l, 0.046, 0.046, 0.046, "dark", segs=8, rings=4)
        body.tag = tag
        knee_l = V((0.195 * side, -0.038, 0.322))
        ank_l = V((0.145 * side, 0.068, 0.162))
        foot_l = V((0.115 * side, -0.030, 0.058))
        catmull_tube(
            body,
            [hip_l, knee_l, ank_l, foot_l],
            [(0.026, 0.026), (0.021, 0.021), (0.015, 0.015), (0.009, 0.009)],
            segs=10,
            samples=3,
            pal_fn="dark",
            cap_start="dark",
            cap_end="thorax_hi",
        )
        body.sphere(knee_l, 0.026, 0.026, 0.026, "thorax_hi", segs=8, rings=4)
        body.sphere(ank_l, 0.019, 0.019, 0.019, "thorax_hi", segs=8, rings=4)
        body.cone(foot_l, foot_l + V((0.006 * side, -0.034, -0.010)), 0.010, "thorax_hi", segs=6, r_tip=0.002)

    # Crisp translucent double wasp wings with dark-charcoal veins (proud 8-sided spars over slim 0.0075m membranes, zero clipping!)
    def _wing_pt(side: int, x: float, z: float, y_off: float, sweep_y: float) -> Vector:
        return V((x * side, y_off + max(0.0, x - 0.05) * sweep_y, z))

    def _closed_vein_loop_8(pts: list[Vector], r_xz_fn, r_y: float = 0.013):
        n = len(pts)
        ext = [pts[-1]] + pts + [pts[0], pts[1]]
        dense = []
        rads = []
        sub = 3
        for i in range(n):
            p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
            r1 = r_xz_fn(i)
            r2 = r_xz_fn((i + 1) % n)
            for k in range(sub):
                t = k / sub
                q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
                dense.append(q)
                rads.append(r1 * (1.0 - t) + r2 * t)
        m = len(dense)
        rings = []
        for i in range(m):
            p_prev = dense[(i - 1) % m]
            p_curr = dense[i]
            p_next = dense[(i + 1) % m]
            tan = (p_next - p_prev).normalized()
            n_y = V((0.0, 1.0, 0.0))
            in_dir = tan.cross(n_y)
            if in_dir.length < 1e-4:
                in_dir = V((1.0, 0.0, 0.0))
            in_dir.normalize()
            nrm = in_dir.cross(tan).normalized()
            rx = rads[i]
            rings.append(core.axis_ring(p_curr, in_dir, nrm, rx, r_y, 8))
        body.loft(rings + [rings[0]], "vein", closed=True)

    def _vein_rib_8(ctrl: list[Vector], radii=0.010, r_y: float = 0.012):
        if isinstance(radii, (int, float)):
            rad_list = [(float(radii), r_y)] * len(ctrl)
        else:
            rad_list = [(float(r), r_y) for r in radii]
        catmull_tube(
            body,
            ctrl,
            rad_list,
            segs=8,
            samples=2,
            pal_fn="vein",
            cap_start="vein",
            cap_end="vein",
            up_hint=V((0.0, 1.0, 0.0)),
        )

    def _wing_membrane(side: int, c_pts: list[Vector], root_pt: Vector):
        # Slim 0.0075m (+/-0.00375m) watertight faceted membrane so proud 8-sided dark-charcoal veins (+/-0.013m) NEVER clip!
        pts = c_pts if side == 1 else c_pts[::-1]
        half_t = 0.00375
        mid_pts = [root_pt.lerp(p, 0.62) for p in pts]
        in_pts = [root_pt.lerp(p, 0.24) for p in pts]
        in_f = [p + V((0.0, -half_t, 0.0)) for p in in_pts]
        mid_f = [p + V((0.0, -half_t, 0.0)) for p in mid_pts]
        out_f = [p + V((0.0, -half_t, 0.0)) for p in pts]
        out_b = [p + V((0.0, half_t, 0.0)) for p in pts]
        mid_b = [p + V((0.0, half_t, 0.0)) for p in mid_pts]
        in_b = [p + V((0.0, half_t, 0.0)) for p in in_pts]

        def _wpal(k: int, _i: int) -> str:
            if k == 2:
                return "vein"
            if k in (0, 5):
                return "wing_tint"
            return "wing_w"

        with mat_slot(body, "gloss"):
            vr = body.loft([in_f, mid_f, out_f, out_b, mid_b, in_b], _wpal, closed=True)
            body.fan(vr[0], root_pt + V((0.0, -half_t, 0.0)), "wing_tint", closed=True, flip=True)
            body.fan(vr[-1], root_pt + V((0.0, half_t, 0.0)), "wing_tint", closed=True, flip=False)

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.088 * side, 0.068, 0.555), 0.042, 0.036, 0.040, "thorax_hi", segs=8, rings=4)
            body.sphere((0.082 * side, 0.102, 0.470), 0.034, 0.032, 0.034, "dark", segs=8, rings=4)
            body.tag = tag

            # Broad swept-back upper forewing with crisp proud 8-sided dark-charcoal venation
            fw_root = V((0.065 * side, 0.068, 0.555))
            body.sphere(fw_root, 0.028, 0.026, 0.028, "thorax_hi", segs=8, rings=4)
            fw_pts = [
                _wing_pt(side, x, z, y_off=0.068, sweep_y=0.45)
                for x, z in (
                    (0.06, 0.56),
                    (0.26, 0.78),
                    (0.52, 0.98),
                    (0.76, 1.07),
                    (0.87, 0.98),
                    (0.83, 0.82),
                    (0.66, 0.67),
                    (0.45, 0.57),
                    (0.24, 0.52),
                    (0.06, 0.51),
                )
            ]
            _wing_membrane(side, fw_pts, fw_root)
            _closed_vein_loop_8(
                fw_pts,
                lambda i: 0.017 if i in (0, 1, 2) else (0.014 if i in (3, 4) else 0.010),
                r_y=0.013,
            )
            c_cell = fw_root.lerp(fw_pts[3], 0.48) + V((0.0, 0.0, -0.020))
            c_mid = fw_root.lerp(fw_pts[5], 0.50)
            c_low = fw_root.lerp(fw_pts[7], 0.52) + V((0.0, 0.0, 0.010))
            _vein_rib_8([fw_root, fw_root.lerp(c_cell, 0.5), c_cell, fw_pts[3]], radii=0.011)
            _vein_rib_8([fw_root, fw_root.lerp(c_low, 0.5), c_low, fw_pts[7]], radii=0.010)
            _vein_rib_8([c_cell, c_mid, c_low], radii=0.010)
            _vein_rib_8([c_cell, fw_pts[2]], radii=0.009)
            _vein_rib_8([c_cell, fw_pts[4]], radii=0.010)
            _vein_rib_8([c_mid, fw_pts[5]], radii=0.009)
            _vein_rib_8([c_low, fw_pts[6]], radii=0.009)
            _vein_rib_8([fw_root, fw_root.lerp(fw_pts[8], 0.5), fw_pts[8]], radii=0.0085)

            # Smaller tucked swept-back lower hindwing cleanly separated (+0.034m Y)
            hw_root = V((0.065 * side, 0.102, 0.470))
            body.sphere(hw_root, 0.022, 0.022, 0.022, "dark", segs=8, rings=4)
            hw_pts = [
                _wing_pt(side, x, z, y_off=0.102, sweep_y=0.45)
                for x, z in (
                    (0.06, 0.48),
                    (0.26, 0.52),
                    (0.50, 0.48),
                    (0.66, 0.39),
                    (0.62, 0.28),
                    (0.42, 0.25),
                    (0.20, 0.32),
                    (0.06, 0.40),
                )
            ]
            _wing_membrane(side, hw_pts, hw_root)
            _closed_vein_loop_8(hw_pts, lambda i: 0.014 if i in (0, 1, 2) else 0.010, r_y=0.0125)
            h_mid = hw_root.lerp(hw_pts[3], 0.52)
            h_low = hw_root.lerp(hw_pts[5], 0.52)
            _vein_rib_8([hw_root, h_mid, hw_pts[3]], radii=0.0095, r_y=0.0115)
            _vein_rib_8([hw_root, h_low, hw_pts[5]], radii=0.0090, r_y=0.0115)
            _vein_rib_8([h_mid, h_low], radii=0.0085, r_y=0.0115)
            _vein_rib_8([h_mid, hw_pts[2]], radii=0.0085, r_y=0.0115)
            _vein_rib_8([h_mid, hw_pts[4]], radii=0.0085, r_y=0.0115)

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.38),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.08, 0.36),
        (0.0, 0.56, 0.12),
        ((0.134, -0.022, 0.525), (0.45, -0.42, 0.38)),
        ((-0.134, -0.022, 0.525), (-0.45, -0.42, 0.38)),
        ((0.092, 0.024, 0.395), (0.115, -0.030, 0.058)),
        ((-0.092, 0.024, 0.395), (-0.115, -0.030, 0.058)),
        root=(0.0, 0.0, 0.24),
    )
    render_spec = dict(spec, target_z=0.52, ortho_scale=1.92)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


# --------------------------------------------------------------------------------------
# #020 Raticate -- hunched upright rat stance, ragged dark-tipped ears, whiskers, buck teeth, naked tail
# --------------------------------------------------------------------------------------
def build_rattata_b1a(spec: dict):
    """Custom builder for Rattata (#019): sleek hunched purple field-mouse with curled lavender forehead tuft,
    bold long curving white whiskers, prominent gleaming twin buck teeth, symmetric cream belly, dark-lined cupped ears,
    agile clawed paws, and a long coiled curled purple rat tail."""
    head_c = (0.0, -0.282, 0.368)
    head_r = (0.172, 0.162, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "teeth": "#fdfbf2",
            "whisker": "#fcfaf5",
            "ear_in": "#43245c",
            "paw": "#f2dec4",
            "fur_hi": "#b585d4",
            "fur_dk": "#563070",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.75),
        sculpt_segs=20,
        sculpt_rings=12,
    )

    # 1) Sleek hunched arched-back purple field-mouse torso with strictly L/R-symmetric flush pale-cream belly
    body.tag = "body"
    ctrl = [
        V((0.0, 0.258, 0.212)),   # tucked rounded rump
        V((0.0, 0.125, 0.326)),   # raised arched mid-back dome
        V((0.0, -0.055, 0.312)),  # supple crouched spine
        V((0.0, -0.195, 0.292)),  # lifted chest/shoulders framing buck teeth & cream chest
    ]
    rads = [(0.150, 0.136), (0.208, 0.188), (0.174, 0.156), (0.136, 0.126)]
    segs_t = 24
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            segs=segs_t,
            samples=5,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, i: "hi" if core.ring_sym_dist(i, segs_t) < (3 if t < 0.22 else (5 if t < 0.80 else 4)) else ("fur_dk" if core.ring_sym_dist(i, segs_t) >= 10 else "main"),
            cs="main",
            ce="hi",
        )
        # Smooth neck bridge seamlessly uniting chest & shoulders into skull
        neck_bridge(body, (0.0, -0.195, 0.292), 0.122, 0.112, head_c, (1, 1, 1), "main", pal_front="hi", segs=16, head_r=head_r)
        # Sculpted muscular haunches & shoulders blended into crouched torso
        for side in (1, -1):
            body.sphere((0.134 * side, 0.158, 0.212), 0.108, 0.134, 0.114, "main", segs=10, rings=6)
            body.sphere((0.108 * side, -0.135, 0.222), 0.084, 0.094, 0.088, "main", segs=10, rings=6)

    # 2) Head: curled lavender forehead tuft, dark-lined cupped ears, bold long white whiskers,
    #    cheek fur tufts, and prominent gleaming twin buck teeth
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Iconic curled lavender forehead tuft deeply seated into upper crown cleanly above Joe's brow
        body.sphere((0.0, head_c[1] - 0.015, head_c[2] + 0.126), 0.040, 0.044, 0.036, "fur_hi", segs=10, rings=6)
        catmull_tube(
            body,
            [
                V((0.0, head_c[1] + 0.012, head_c[2] + 0.112)),
                V((0.0, head_c[1] - 0.025, head_c[2] + 0.185)),
                V((0.0, head_c[1] - 0.085, head_c[2] + 0.240)),
                V((0.0, head_c[1] - 0.145, head_c[2] + 0.248)),
                V((0.0, head_c[1] - 0.168, head_c[2] + 0.212)),
                V((0.0, head_c[1] - 0.135, head_c[2] + 0.184)),
            ],
            [(0.042, 0.038), (0.048, 0.042), (0.040, 0.036), (0.028, 0.026), (0.018, 0.016), (0.008, 0.008)],
            segs=10,
            samples=3,
            pal_fn=lambda _k, i: "fur_hi" if i in (0, 1, 2, 8, 9) else "main",
            cap_start="main",
            cap_end="fur_hi",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        # Subtle symmetric forehead tuft side-lock wisps flanking the central curl
        for side in (1, -1):
            curved_blade(
                body,
                V((0.022 * side, head_c[1] - 0.018, head_c[2] + 0.125)),
                V((0.042 * side, head_c[1] - 0.056, head_c[2] + 0.174)),
                V((0.048 * side, head_c[1] - 0.095, head_c[2] + 0.194)),
                0.034,
                0.025,
                0.015,
                "fur_hi",
                "main",
                up_hint=V((0.0, 0.0, 1.0)),
            )

        # Plush creamy-ivory lower muzzle & chin pad cleanly below Joe's chin (zero face clip)
        body.sphere((0.0, head_c[1] - 0.048, head_c[2] - 0.096), 0.078, 0.068, 0.034, "hi", segs=12, rings=6)
        for side in (1, -1):
            # Dark-lined cupped purple mouse ears deeply seated inside upper skull (base_out == 0.000m)
            body.sphere((0.086 * side, head_c[1] + 0.016, head_c[2] + 0.084), 0.050, 0.050, 0.048, "main", segs=10, rings=6)
            leaf_tube(
                body,
                [
                    V((0.076 * side, head_c[1] + 0.012, head_c[2] + 0.066)),
                    V((0.132 * side, head_c[1] + 0.036, head_c[2] + 0.140)),
                    V((0.184 * side, head_c[1] + 0.058, head_c[2] + 0.218)),
                    V((0.198 * side, head_c[1] + 0.072, head_c[2] + 0.270)),
                ],
                [0.058, 0.092, 0.074, 0.022],
                [0.032, 0.034, 0.024, 0.012],
                "main",
                "ear_in",
                trough=0.028,
                hint=(0.30 * side, -0.90, 0.24),
                segs=14,
                samples=4,
            )
            # Plush creamy-ivory whisker pads + swept purple/lavender cheek fur tufts
            body.sphere((0.046 * side, head_c[1] - 0.058, head_c[2] - 0.088), 0.042, 0.040, 0.028, "hi", segs=10, rings=5)
            body.sphere((0.108 * side, head_c[1] - 0.022, head_c[2] - 0.048), 0.058, 0.056, 0.046, "main", segs=10, rings=5)
            curved_blade(
                body,
                V((0.106 * side, head_c[1] - 0.024, head_c[2] - 0.058)),
                V((0.174 * side, head_c[1] + 0.004, head_c[2] - 0.044)),
                V((0.224 * side, head_c[1] + 0.044, head_c[2] - 0.022)),
                0.046,
                0.034,
                0.020,
                "fur_hi",
                "main",
                up_hint=V((0.0, 0.0, 1.0)),
            )
            curved_blade(
                body,
                V((0.092 * side, head_c[1] - 0.030, head_c[2] - 0.084)),
                V((0.152 * side, head_c[1] - 0.002, head_c[2] - 0.084)),
                V((0.194 * side, head_c[1] + 0.032, head_c[2] - 0.076)),
                0.038,
                0.028,
                0.016,
                "fur_hi",
                "main",
                up_hint=V((0.0, 0.0, 1.0)),
            )
            # Bold long curving WHITE whiskers (3 per cheek!) deeply seated inside cheek pads
            for kz, ky, out_x, back_y, lift_z, r_b in (
                (0.034, -0.008, 0.355, 0.072, 0.078, 0.0078),
                (0.004, -0.016, 0.375, 0.092, 0.022, 0.0082),
                (-0.024, -0.006, 0.335, 0.088, -0.028, 0.0074),
            ):
                catmull_tube(
                    body,
                    [
                        V((0.076 * side, head_c[1] - 0.044 + ky, head_c[2] - 0.054 + kz)),
                        V((0.188 * side, head_c[1] - 0.026 + ky, head_c[2] - 0.048 + kz + lift_z * 0.25)),
                        V((0.285 * side, head_c[1] + 0.014 + ky + back_y * 0.52, head_c[2] - 0.040 + kz + lift_z * 0.65)),
                        V((out_x * side, head_c[1] + 0.054 + ky + back_y, head_c[2] - 0.034 + kz + lift_z)),
                    ],
                    [(r_b, r_b), (r_b * 0.72, r_b * 0.72), (r_b * 0.42, r_b * 0.42), (0.0020, 0.0020)],
                    segs=8,
                    samples=3,
                    pal_fn="whisker",
                    cap_start="whisker",
                    cap_end="whisker",
                )

    # Prominent gleaming twin ivory buck teeth cleanly tucked below Joe's chin & muzzle pad
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            cx = 0.017 * side
            w0, w1, w2 = 0.0125, 0.013, 0.0105
            t0, t1, t2 = 0.012, 0.010, 0.0035
            y0, y1, y2 = head_c[1] - 0.090, head_c[1] - 0.112, head_c[1] - 0.112
            z0, z1, z2 = head_c[2] - 0.088, head_c[2] - 0.128, head_c[2] - 0.166
            tooth_rings = [
                [V((cx - w0, y0 - t0, z0)), V((cx + w0, y0 - t0, z0)), V((cx + w0, y0 + t0, z0)), V((cx - w0, y0 + t0, z0))],
                [V((cx - w1, y1 - t1, z1)), V((cx + w1, y1 - t1, z1)), V((cx + w1, y1 + t1 * 0.75, z1)), V((cx - w1, y1 + t1 * 0.75, z1))],
                [V((cx - w2, y2 - t2, z2)), V((cx + w2, y2 - t2, z2)), V((cx + w2, y2 + t2 * 0.6, z2)), V((cx - w2, y2 + t2 * 0.6, z2))],
            ]
            body.loft(tooth_rings, "teeth", closed=True, cap_start="teeth", cap_end="teeth")

    # 3) Agile bent crouched limbs & grounded 3-toed clawed creamy-ivory paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V((0.108 * side, -0.145, 0.212))
        body.sphere(sh, 0.062, 0.066, 0.060, "main", segs=10, rings=6)
        body.tag = tag
        el = V((0.152 * side, -0.102, 0.136))
        wr = V((0.134 * side, -0.184, 0.036))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.052, 0.054), (0.044, 0.046), (0.036, 0.038)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="paw",
            )
            arched_paw(body, 0.134 * side, -0.214, 0.0, 0.096, 0.130, 0.042, "paw", pal_claw="horn", claw_count=3, claw_len=0.030, claw_r=0.0095)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip = V((0.124 * side, 0.158, 0.212))
        body.sphere(hip, 0.078, 0.086, 0.078, "main", segs=10, rings=6)
        body.tag = tag
        knee = V((0.166 * side, 0.096, 0.146))
        hock = V((0.170 * side, 0.188, 0.078))
        ankle = V((0.154 * side, 0.126, 0.036))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip, knee, hock, ankle],
                [(0.066, 0.074), (0.058, 0.062), (0.046, 0.050), (0.038, 0.042)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="paw",
            )
            arched_paw(body, 0.154 * side, 0.088, 0.0, 0.108, 0.158, 0.044, "paw", pal_claw="horn", claw_count=3, claw_len=0.034, claw_r=0.0105)

    # 4) Long expressive coiled curled purple rat tail spiraling behind the arched back
    body.tag = "tail"
    with mat_slot(body, "matte"):
        tail_pts = [
            V((0.00, 0.228, 0.210)),
            V((0.02, 0.372, 0.238)),
            V((0.07, 0.505, 0.352)),
            V((0.10, 0.555, 0.515)),
            V((0.08, 0.495, 0.675)),
            V((0.02, 0.365, 0.742)),
            V((-0.04, 0.272, 0.688)),
            V((-0.05, 0.292, 0.592)),
            V((-0.01, 0.358, 0.552)),
            V((0.03, 0.398, 0.592)),
        ]
        tail_rads = [
            (0.058, 0.056),
            (0.048, 0.048),
            (0.042, 0.042),
            (0.038, 0.038),
            (0.034, 0.034),
            (0.028, 0.028),
            (0.023, 0.023),
            (0.018, 0.018),
            (0.013, 0.013),
            (0.008, 0.008),
        ]
        catmull_tube(
            body,
            tail_pts,
            tail_rads,
            segs=12,
            samples=4,
            pal_fn=lambda _k, i: "fur_hi" if i in (0, 1, 2, 10, 11) else ("fur_dk" if i in (5, 6, 7) else "main"),
            cap_start="main",
            cap_end="fur_hi",
        )

    bones = [
        ("Root", None, (0.0, 0.03, 0.13), (0.0, 0.03, 0.26)),
        ("Body", "Root", (0.0, 0.03, 0.26), (0.0, -0.18, 0.29)),
        ("Head", "Body", (0.0, -0.18, 0.29), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.21), (0.07, 0.50, 0.58)),
        ("Arm.L", "Body", (0.108, -0.145, 0.212), (0.134, -0.184, 0.02)),
        ("Arm.R", "Body", (-0.108, -0.145, 0.212), (-0.134, -0.184, 0.02)),
        ("Leg.L", "Root", (0.124, 0.158, 0.212), (0.154, 0.126, 0.02)),
        ("Leg.R", "Root", (-0.124, 0.158, 0.212), (-0.154, 0.126, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_raticate_b1a(spec: dict):
    head_c = (0.0, -0.215, 0.562)
    head_r = (0.196, 0.180, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "tail_pink": "#df9e7e",
            "tail_dk": "#b8795b",
            "ear_in": "#4a2c12",
            "teeth": "#fdfbf2",
            "whisker": "#fcfaf5",
            "fur_hi": "#d69c56",
            "fur_dk": "#7b4c20",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=20,
        sculpt_rings=12,
    )

    def _chisel_tooth(side: int):
        """Huge gleaming beveled curved ivory chisel buck tooth cleanly below Joe's chin."""
        cx = 0.028 * side
        w0, w1, w2 = 0.022, 0.024, 0.020
        t0, t1, t2 = 0.016, 0.013, 0.004
        y0, y1, y2, y3 = -0.296, -0.326, -0.328, -0.314
        z0, z1, z2, z3 = 0.472, 0.432, 0.386, 0.340
        rings = [
            [
                V((cx - w0, y0 - t0, z0)),
                V((cx + w0, y0 - t0, z0)),
                V((cx + w0, y0 + t0, z0)),
                V((cx - w0, y0 + t0, z0)),
            ],
            [
                V((cx - w1, y1 - t1, z1)),
                V((cx + w1, y1 - t1, z1)),
                V((cx + w1, y1 + t1, z1)),
                V((cx - w1, y1 + t1, z1)),
            ],
            [
                V((cx - w1 * 0.96, y2 - t1 * 0.85, z2)),
                V((cx + w1 * 0.96, y2 - t1 * 0.85, z2)),
                V((cx + w1 * 0.96, y2 + t1 * 0.75, z2)),
                V((cx - w1 * 0.96, y2 + t1 * 0.75, z2)),
            ],
            [
                V((cx - w2, y3 - t2, z3)),
                V((cx + w2, y3 - t2, z3)),
                V((cx + w2, y3 + t2 * 0.65, z3)),
                V((cx - w2, y3 + t2 * 0.65, z3)),
            ],
        ]
        body.loft(rings, "teeth", closed=True, cap_start="teeth", cap_end="teeth")

    def _notched_ear(side: int):
        """Crisp jagged notched dark-lined tan ear deeply seated in upper skull."""
        body.sphere((0.108 * side, -0.180, 0.652), 0.052, 0.052, 0.048, "main", segs=10, rings=6)
        pts_raw = [
            V((0.100 * side, -0.178, 0.640)),
            V((0.140 * side, -0.162, 0.686)),
            V((0.176 * side, -0.148, 0.728)),
            V((0.198 * side, -0.138, 0.758)),
            V((0.216 * side, -0.130, 0.786)),
            V((0.230 * side, -0.124, 0.812)),
            V((0.242 * side, -0.118, 0.834)),
            V((0.246 * side, -0.114, 0.852)),
        ]
        # Jagged Gen-1 Raticate outer-rim width profile with 2 crisp V-notches
        w_in = [0.054, 0.072, 0.084, 0.082, 0.074, 0.062, 0.042, 0.016]
        w_out = [0.054, 0.074, 0.088, 0.046, 0.084, 0.042, 0.052, 0.014]
        thicks = [0.032, 0.034, 0.032, 0.026, 0.028, 0.022, 0.018, 0.010]
        segs = 14
        hint = V((0.22 * side, -0.92, 0.22)).normalized()
        m = len(pts_raw)
        rings = []
        prev_v = hint
        for i, c in enumerate(pts_raw):
            tan = (pts_raw[min(i + 1, m - 1)] - pts_raw[max(i - 1, 0)]).normalized()
            u = tan.cross(prev_v)
            if u.length < 1e-4:
                u = tan.cross(hint)
            u.normalize()
            # Ensure +u always points outward (+X * side) so outer-rim notches stay on the outer edge!
            if u.x * side < 0:
                u = -u
            v = u.cross(tan).normalized()
            if v.y > 0:
                v = -v
            prev_v = v
            th = thicks[i]
            tr = 0.026 * min(1.0, th / thicks[0])
            ring = []
            for j in range(segs):
                a = 2.0 * math.pi * j / segs
                ca, sa = math.cos(a), math.sin(a)
                w_side = w_out[i] if ca >= 0 else w_in[i]
                vv = th * 0.5 * sa - tr * sa * sa if sa > 0 else th * sa
                ring.append(c + u * (w_side * ca) + v * vv)
            rings.append(ring)
        front = set(range(2, 5))
        body.loft(
            rings,
            lambda _k, j: "ear_in" if j in front else ("fur_dk" if j in (0, 1, 5, 6) else "main"),
            closed=True,
            cap_start="main",
            cap_end="main",
        )

    def _webbed_hind_foot(side: int):
        """Broad sturdy 3-toed webbed cream hind foot with splayed digits and ivory claws."""
        fx = 0.194 * side
        arched_paw(body, fx, -0.068, 0.0, 0.146, 0.228, 0.054, "hi", pal_claw="horn", claw_count=3, claw_len=0.048, claw_r=0.015)
        with mat_slot(body, "matte"):
            for toe_a, toe_b in ((-0.048, 0.0), (0.0, 0.048)):
                p0 = V((fx + toe_a * 0.65, -0.106, 0.026))
                p1 = V((fx + toe_a * 1.22, -0.192, 0.020))
                p2 = V((fx + toe_b * 1.22, -0.192, 0.020))
                p3 = V((fx + toe_b * 0.65, -0.106, 0.026))
                body.bevel_plate([p0, p1, p2, p3], V((0.0, 0.0, -0.018)), "hi", "hi", "hi", bevel=0.14)

    # 1) Fiercer plump hunched warm-tan giant rat torso with strictly L/R-symmetric flush creamy-beige belly
    body.tag = "body"
    spine_ctrl = [
        V((0.0, 0.148, 0.178)),   # low stout rump
        V((0.0, 0.088, 0.292)),   # plump mid-belly / hunched back
        V((0.0, -0.012, 0.412)),  # broad muscular hunched shoulders
        V((0.0, -0.122, 0.504)),  # hunched upper chest/neck base
    ]
    spine_rads = [
        (0.242, 0.218),
        (0.312, 0.286),
        (0.300, 0.272),
        (0.222, 0.200),
    ]
    n_seg = 26
    with mat_slot(body, "matte"):
        tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=n_seg,
            samples=5,
            ventral=(0.0, -1.0, 0.15),
            pal=lambda t, i: "hi" if core.ring_sym_dist(i, n_seg) < (3 if t < 0.20 else (5 if t < 0.72 else 4)) else ("fur_hi" if core.ring_sym_dist(i, n_seg) >= 11 and t > 0.30 else "main"),
            cs="main",
            ce="hi",
        )
        # Seamless hunched trapezius/neck bridge uniting broad shoulders into skull
        neck_bridge(body, (0.0, -0.122, 0.504), 0.192, 0.174, head_c, (1, 1, 1), "main", pal_front="hi", segs=16, head_r=head_r)
        # Sleek contoured cream chest warmth tucked smoothly beneath huge buck teeth (no blocky shelf)
        body.sphere((0.0, -0.228, 0.416), 0.124, 0.084, 0.084, "hi", segs=14, rings=7)

    # 2) Head: broad fierce cheeks, flared spiky cheek fur ruffs, bold sweeping WHITE whiskers (3 per cheek!),
    #    sleek flush muzzle pads + huge gleaming ivory twin buck teeth, & jagged notched dark-lined tan ears
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Smooth flush cream upper-lip pad tucked behind the huge buck teeth (zero blocky lip pillow)
        body.sphere((0.0, -0.236, 0.464), 0.052, 0.040, 0.022, "hi", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.032 * side, -0.242, 0.466), 0.034, 0.028, 0.020, "hi", segs=10, rings=5)
            body.sphere((0.106 * side, -0.202, 0.520), 0.070, 0.068, 0.058, "main", segs=10, rings=6)
            # Fierce spiky cheek fur ruffs framing the lower jawline cleanly below the whiskers
            for y_off, z_off, ox, oy, oz, wb, wm, th, p_top in (
                (-0.194, 0.500, 0.336, -0.112, 0.508, 0.064, 0.050, 0.026, "fur_hi"),
                (-0.188, 0.464, 0.326, -0.098, 0.442, 0.060, 0.046, 0.024, "main"),
                (-0.180, 0.432, 0.290, -0.082, 0.388, 0.052, 0.038, 0.022, "main"),
            ):
                curved_blade(
                    body,
                    V((0.120 * side, y_off, z_off)),
                    V((0.228 * side, (y_off + oy) * 0.5 - 0.015, (z_off + oz) * 0.5)),
                    V((ox * side, oy, oz)),
                    wb,
                    wm,
                    th,
                    p_top,
                    "fur_dk",
                    up_hint=V((0.0, 0.0, 1.0)),
                )
            # Bold long sweeping WHITE whiskers (3 per cheek!) fanning clearly above the cheek fur ruff
            for kz, ky, out_x, back_y, lift_z, r_b in (
                (0.052, -0.010, 0.465, 0.092, 0.124, 0.0092),
                (0.022, -0.020, 0.505, 0.122, 0.054, 0.0096),
                (-0.008, -0.012, 0.445, 0.110, -0.006, 0.0086),
            ):
                catmull_tube(
                    body,
                    [
                        V((0.108 * side, -0.226 + ky, 0.526 + kz)),
                        V((0.238 * side, -0.214 + ky, 0.538 + kz * 1.15 + lift_z * 0.24)),
                        V((0.368 * side, -0.160 + ky + back_y * 0.55, 0.552 + kz * 1.35 + lift_z * 0.64)),
                        V((out_x * side, -0.090 + ky + back_y, 0.564 + kz * 1.45 + lift_z)),
                    ],
                    [(r_b, r_b), (r_b * 0.72, r_b * 0.72), (r_b * 0.42, r_b * 0.42), (0.0024, 0.0024)],
                    segs=8,
                    samples=3,
                    pal_fn="whisker",
                    cap_start="whisker",
                    cap_end="whisker",
                )

            _notched_ear(side)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            _chisel_tooth(side)

    # 3) Broad muscular shoulders & sturdy 3-clawed forepaws in fierce ready crouch
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.204 * side, -0.075, 0.418), 0.098, 0.094, 0.090, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((0.210 * side, -0.090, 0.410), 0.086, 0.084, 0.080, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [
                V((0.194 * side, -0.082, 0.412)),
                V((0.244 * side, -0.172, 0.354)),
                V((0.212 * side, -0.278, 0.298)),
            ],
            [(0.076, 0.070), (0.062, 0.058), (0.048, 0.046)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="hi",
        )
        arched_paw(body, 0.212 * side, -0.304, 0.278, 0.082, 0.114, 0.046, "hi", pal_claw="horn", claw_count=3, claw_len=0.042, claw_r=0.013)

    # 4) Chunky muscular crouched haunches + sturdy calves + broad 3-toed webbed hind feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.190 * side, 0.108, 0.228), 0.140, 0.148, 0.124, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((0.196 * side, 0.104, 0.222), 0.138, 0.146, 0.124, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [
                V((0.192 * side, 0.102, 0.206)),
                V((0.196 * side, 0.022, 0.128)),
                V((0.194 * side, 0.036, 0.062)),
                V((0.194 * side, -0.020, 0.042)),
            ],
            [(0.114, 0.118), (0.094, 0.098), (0.074, 0.078), (0.062, 0.066)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="hi",
        )
        _webbed_hind_foot(side)

    # 5) Long muscular tapering ringed rat tail sweeping boldly behind
    body.tag = "tail"
    body.sphere((0.0, 0.268, 0.208), 0.074, 0.074, 0.070, "tail_pink", segs=10, rings=6)
    catmull_tube(
        body,
        [
            V((0.00, 0.268, 0.208)),
            V((0.10, 0.448, 0.178)),
            V((0.24, 0.618, 0.275)),
            V((0.32, 0.712, 0.482)),
            V((0.30, 0.722, 0.695)),
            V((0.19, 0.648, 0.855)),
        ],
        [(0.064, 0.062), (0.050, 0.048), (0.038, 0.036), (0.027, 0.026), (0.017, 0.017), (0.007, 0.007)],
        segs=12,
        samples=5,
        pal_fn=lambda k, _i: "tail_dk" if (k % 3 == 2) else "tail_pink",
        cap_start="tail_pink",
        cap_end="tail_pink",
    )

    bones = _joe_bones_biped(
        (0.0, 0.08, 0.24),
        (0.0, -0.11, 0.50),
        head_c,
        head_r,
        (0.0, 0.268, 0.208),
        (0.24, 0.66, 0.80),
        ((0.194, -0.082, 0.412), (0.212, -0.304, 0.28)),
        ((-0.194, -0.082, 0.412), (-0.212, -0.304, 0.28)),
        ((0.192, 0.104, 0.222), (0.194, -0.08, 0.04)),
        ((-0.192, 0.104, 0.222), (-0.194, -0.08, 0.04)),
        root=(0.0, 0.10, 0.14),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _outward_quad_leg(
    part: core.Part,
    is_front: bool,
    side: int,
    tag: str,
    lx_sock: float,
    lx_out: float,
    ly: float,
    top_z: float,
    r_top: float,
    r_bot: float,
    pal_leg: str,
    pal_foot: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
):
    """Quadruped leg with a body-tagged socket bulge and outward-flared limb column outside the torso hull."""
    part.tag = "body"
    part.sphere((lx_sock * side, ly, top_z), r_top * 1.05, r_top * 1.12, r_top * 1.02, pal_leg, segs=8, rings=5)
    part.tag = tag
    sx_start = (lx_sock + (lx_out - lx_sock) * 0.42) * side
    sx_mid = lx_out * side
    sx_bot = (lx_out - 0.008) * side
    if is_front:
        pts = [
            ((sx_start, ly, top_z), r_top * 0.92, r_top * 0.98),
            ((sx_mid, ly + 0.025, top_z * 0.56), r_top * 0.82, r_top * 0.88),
            ((sx_bot, ly - 0.010, 0.036), r_bot, r_bot * 1.04),
        ]
    else:
        pts = [
            ((sx_start, ly, top_z), r_top * 0.96, r_top * 1.04),
            ((sx_mid, ly - 0.035, top_z * 0.60), r_top * 0.84, r_top * 0.92),
            ((sx_mid * 0.99, ly + 0.024, top_z * 0.28), r_bot * 1.02, r_bot * 1.06),
            ((sx_bot, ly - 0.010, 0.036), r_bot, r_bot * 1.04),
        ]
    part.limb(pts, pal_leg, segs=8, cap_start=pal_leg, cap_end=pal_foot)
    arched_paw(
        part,
        sx_bot,
        ly - 0.036,
        0.0,
        max(0.080, r_bot * 1.48),
        max(0.108, r_bot * 1.80),
        0.044,
        pal_foot,
        pal_claw=pal_claw,
        claw_count=claw_count,
    )


def _nido_contoured_patch(
    part: core.Part,
    front_pts: list[Vector],
    ctr_pt: Vector,
    out_nrm: Vector,
    depth: float = 0.018,
    pal_top: str = "spot",
    pal_rim: str = "main_dk",
):
    """Closed surface-hugging spot patch embedded cleanly into curved skin with zero raised coaster edges."""
    n = len(front_pts)
    if n < 3:
        return
    nrm = out_nrm.normalized()
    avg_cross = V((0.0, 0.0, 0.0))
    for i in range(n):
        avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
    pts_f = front_pts[::-1] if avg_cross.dot(nrm) < 0 else list(front_pts)
    pts_b = [p - nrm * depth for p in pts_f]
    ctr_b = ctr_pt - nrm * (depth * 1.15)
    vr_f = [part.vert(p) for p in pts_f]
    vr_b = [part.vert(p) for p in pts_b]
    vc_f = part.vert(ctr_pt)
    vc_b = part.vert(ctr_b)
    for i in range(n):
        j = (i + 1) % n
        part.face((vr_f[i], vr_f[j], vc_f), pal_top)
        part.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
        part.face((vr_b[j], vr_b[i], vc_b), pal_rim)


def _nido_ellipsoid_patch(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    u_ang: float,
    v_ang: float,
    du: float,
    dv: float,
    n_pts: int = 6,
):
    """Sample a flush surface-conforming hexagonal/diamond patch directly on a curved body/skull ellipsoid."""
    cx, cy, cz = center
    rx, ry, rz = radii

    def _spt(ua: float, va: float, proud: float) -> Vector:
        cu, su = math.cos(ua), math.sin(ua)
        cv, sv = math.cos(va), math.sin(va)
        nx, ny, nz = cu * cv / rx, su * cv / ry, sv / rz
        nlen = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9
        return V((cx + rx * cu * cv + proud * nx / nlen, cy + ry * su * cv + proud * ny / nlen, cz + rz * sv + proud * nz / nlen))

    pts = [_spt(u_ang + du * math.cos(2.0 * math.pi * i / n_pts), v_ang + dv * math.sin(2.0 * math.pi * i / n_pts), 0.004) for i in range(n_pts)]
    ctr = _spt(u_ang, v_ang, 0.007)
    cu, su = math.cos(u_ang), math.sin(u_ang)
    cv, sv = math.cos(v_ang), math.sin(v_ang)
    nrm = V((cu * cv / rx, su * cv / ry, sv / rz)).normalized()
    _nido_contoured_patch(part, pts, ctr, nrm, depth=0.018, pal_top="spot", pal_rim="main_dk")


def _nido_cupped_ear(
    part: core.Part,
    side: int,
    axis_pts: list[Vector],
    widths: list[float],
    thicks: list[float],
    fwd_dir: Vector,
    socket_a: Vector,
    socket_b: Vector,
    socket_r: tuple[float, float],
    pal_main: str = "main",
    pal_hi: str = "main_hi",
    pal_in: str = "ear_in",
    pal_dk: str = "main_dk",
    serrations: tuple[tuple[int, float, float, float, str], ...] = (),
):
    """Build a deeply seated 8-vert closed cupped angular Nidoran/Nidorina ear matching v44 nidoqueenjoe."""
    part.limb(
        [
            (socket_a, socket_r[0], socket_r[1]),
            (socket_b, socket_r[0] * 0.90, socket_r[1] * 0.86),
        ],
        pal_main,
        segs=8,
        cap_start=pal_dk,
        cap_end=pal_main,
    )
    fwd_n = fwd_dir.normalized()
    ear_rings = []
    outer_rim = []
    m_pts = len(axis_pts)
    for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
        tan = axis_pts[min(k + 1, m_pts - 1)] - axis_pts[max(k - 1, 0)]
        u_lat = tan.cross(fwd_n).normalized()
        if u_lat.x * side < 0:
            u_lat = -u_lat
        hw_in = hw * 0.56
        trough = thk * 0.72
        outer_pt = cp + u_lat * hw + fwd_n * (thk * 0.16)
        outer_rim.append((outer_pt, u_lat, tan))
        ear_rings.append([
            cp - u_lat * hw + fwd_n * (thk * 0.16),
            cp - u_lat * hw_in + fwd_n * (thk * 0.44),
            cp - fwd_n * trough,
            cp + u_lat * hw_in + fwd_n * (thk * 0.44),
            outer_pt,
            cp + u_lat * (hw * 0.56) - fwd_n * (thk * 0.90),
            cp - fwd_n * (thk * 1.18),
            cp - u_lat * (hw * 0.56) - fwd_n * (thk * 0.90),
        ])

    part.loft(
        ear_rings,
        lambda _k, idx: pal_in if idx in (1, 2) else (pal_hi if idx in (0, 3) else pal_main),
        closed=True,
        cap_start=pal_dk,
        cap_end=pal_main,
    )

    for r_idx, sp_len, sp_rad, sp_up, sp_pal in serrations:
        p_rim, u_l, _ = outer_rim[r_idx]
        base_sp = p_rim - u_l * 0.025
        tip_sp = p_rim + u_l * sp_len + V((0.0, 0.015, sp_up))
        part.cone(base_sp, tip_sp, (sp_rad, sp_rad * 0.76), sp_pal, segs=5, r_tip=0.004)


def build_nidoran_b1a(spec: dict):
    """Sleek athletic sky-teal Gen-1 Nidorina (#030) matching v44 nidoqueenjoe craft."""
    cid = spec["id"]
    body_r = float(spec.get("body_r", 0.252))
    head_c = tuple(spec.get("head_c", (0.0, -0.275, 0.615)))
    head_r = (0.192, 0.180, 0.164)
    pal_extra = {
        "main_hi": "#92d4e4",
        "main_dk": "#2c6b82",
        "ear_in": "#1a5264",
        "spot": "#235574",
        "belly": "#d8eef5",
        "belly_rim": "#a8cedb",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )
    pal["main"] = "#62b2c6"
    pal["dark"] = "#2c6b82"
    pal["hi"] = "#cbeaf2"
    core.set_palette(pal)
    mat_pal = core.make_pbr_materials(f"Mat_{spec.get('title', cid.capitalize())}")

    # --- Head: sleek cranium, sculpted lower snout + tiny fierce fangs below chin, flush forehead spot, cupped serrated ears
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Occipital skull volume
        body.sphere((0.0, hy + 0.044, hz + 0.022), head_r[0] * 0.88, head_r[1] * 0.86, head_r[2] * 0.84, "main", segs=12, rings=6)
        # Sleek sculpted lower muzzle/chin cleanly sloping away below Joe's chin (zero crease, zero face clipping)
        _snout_loft(
            body,
            hy,
            hz,
            (
                (0.015, -0.074, 0.142, 0.016, 0.064),
                (-0.075, -0.096, 0.116, 0.018, 0.050),
                (-0.148, -0.112, 0.082, 0.016, 0.036),
                (-0.200, -0.120, 0.044, 0.010, 0.020),
            ),
            pal_main="main",
            pal_hi="main_hi",
            pal_bot="belly",
        )
        # Sleek small central forehead horn crest deeply seated on upper skull
        body.cone((0.0, hy - 0.012, hz + head_r[2] * 0.68), (0.0, hy - 0.068, hz + head_r[2] * 1.12), 0.034, "main", segs=6, r_tip=0.006)
        # Flush dark-teal forehead spot hugging upper skull smoothly (zero raised block edges)
        _nido_ellipsoid_patch(body, (0.0, hy, hz), head_r, -math.pi * 0.5, 1.06, 0.22, 0.18, n_pts=6)

        for side in (1, -1):
            # Cheek pads + 2 swept-back angular cheek whisker-spines per side
            body.sphere((head_r[0] * 0.74 * side, hy - 0.018, hz - 0.040), 0.060, 0.064, 0.048, "main", segs=10, rings=5)
            for dz, dy, len_x, r_w in ((0.016, 0.008, 1.16, 0.022), (-0.018, 0.022, 1.10, 0.018)):
                curved_blade(
                    body,
                    V((head_r[0] * 0.62 * side, hy - 0.022 + dy, hz - 0.034 + dz)),
                    V((head_r[0] * 0.92 * side, hy + 0.034 + dy, hz - 0.028 + dz)),
                    V((head_r[0] * len_x * side, hy + 0.098 + dy, hz - 0.012 + dz)),
                    r_w * 1.5,
                    r_w,
                    r_w * 0.8,
                    "main_hi",
                    "main_dk",
                    up_hint=V((0.0, 0.0, 1.0)),
                )
            # Crisp fierce supraorbital brow ridge framing Joe's eyes
            brow_pts = [
                V((0.026 * side, hy - 0.118, hz + 0.120)),
                V((0.106 * side, hy - 0.096, hz + 0.132)),
                V((0.156 * side, hy - 0.040, hz + 0.104)),
                V((0.110 * side, hy - 0.062, hz + 0.090)),
                V((0.026 * side, hy - 0.098, hz + 0.096)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.050, -0.022)), "main_hi", "main_dk", "main", bevel=0.20)

        # Crisp cupped angular serrated dark-teal-lined ears deeply seated in skull (matching nidoqueenjoe)
        ez0 = hz + head_r[2] * 0.28
        for side in (1, -1):
            _nido_cupped_ear(
                body,
                side,
                [
                    V((0.078 * side, hy + 0.018, ez0 - 0.022)),
                    V((0.168 * side, hy + 0.052, ez0 + 0.088)),
                    V((0.258 * side, hy + 0.090, ez0 + 0.205)),
                    V((0.322 * side, hy + 0.125, ez0 + 0.312)),
                    V((0.358 * side, hy + 0.150, ez0 + 0.392)),
                ],
                [0.064, 0.120, 0.136, 0.092, 0.018],
                [0.036, 0.038, 0.032, 0.024, 0.014],
                V((-0.14 * side, -0.96, 0.24)),
                V((0.068 * side, hy + 0.010, ez0 - 0.018)),
                V((0.142 * side, hy + 0.042, ez0 + 0.068)),
                (0.050, 0.042),
                pal_main="main",
                pal_hi="main_hi",
                pal_in="ear_in",
                pal_dk="main_dk",
                serrations=(
                    (2, 0.088, 0.030, 0.072, "main_hi"),
                    (3, 0.098, 0.026, 0.086, "main_hi"),
                ),
            )

    # Cute fierce tiny ivory lower-jaw fangs cleanly below Joe's chin (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.056 * side, hy - 0.172, hz - 0.118),
                (0.060 * side, hy - 0.180, hz - 0.088),
                0.015,
                "horn",
                segs=5,
                r_tip=0.002,
            )

    # --- Torso: sleek athletic sky-teal quadruped with pale belly, flush spots, and crisp dorsal spine row
    body.tag = "body"
    tz_rump = 0.275
    tz_chest = 0.385
    y_chest = -0.180
    y_mid = 0.085
    y_rump = 0.345
    segs_t = 20
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, y_rump + 0.082, tz_rump - 0.040),
                (0.0, y_rump - 0.040, tz_rump + 0.012),
                (0.0, y_mid, (tz_rump + tz_chest) * 0.5 + 0.014),
                (0.0, y_chest + 0.052, tz_chest - 0.004),
                (0.0, y_chest - 0.046, tz_chest + 0.018),
            ],
            [
                (body_r * 0.56, body_r * 0.48),
                (body_r * 1.14, body_r * 1.02),
                (body_r * 1.04, body_r * 0.94),
                (body_r * 1.02, body_r * 0.94),
                (body_r * 0.78, body_r * 0.72),
            ],
            segs=segs_t,
            samples=4,
            ventral=(0, 0, -1),
            pal=lambda t, i: "belly" if (0.34 < t < 0.94 and core.ring_sym_dist(i, segs_t) <= 2) else ("main_hi" if core.ring_sym_dist(i, segs_t) >= segs_t // 2 - 2 else "main"),
            cs="main",
            ce="main",
        )
        # Proud athletic neck bridge lifting head alertly
        tube(
            body,
            [
                (0.0, y_chest - 0.018, tz_chest + 0.015),
                (0.0, (y_chest + hy) * 0.52, (tz_chest + hz) * 0.50),
                (0.0, hy + 0.042, hz - 0.025),
            ],
            [
                (body_r * 0.80, body_r * 0.74),
                (head_r[0] * 0.90, head_r[2] * 0.86),
                (head_r[0] * 0.80, head_r[2] * 0.76),
            ],
            segs=14,
            samples=2,
            ventral=(0, 0, -1),
            pal=lambda t, i: "belly" if (t < 0.55 and core.ring_sym_dist(i, 14) <= 1) else "main",
            cs="main",
            ce="main",
        )

        # Muscular shoulder/chest & hind haunch volumes
        for side in (1, -1):
            body.sphere((body_r * 0.76 * side, y_rump - 0.068, tz_rump - 0.014), body_r * 0.52, body_r * 0.62, body_r * 0.56, "main", segs=10, rings=6)
            body.sphere((body_r * 0.70 * side, y_chest + 0.052, tz_chest - 0.016), body_r * 0.44, body_r * 0.48, body_r * 0.46, "main", segs=10, rings=5)

            # Flush dark-teal spots hugging haunches, mid-flanks, and shoulders cleanly (zero raised coaster edges)
            _nido_ellipsoid_patch(body, (0.0, y_mid, (tz_rump + tz_chest) * 0.5 + 0.014), (body_r * 1.04, 0.24, body_r * 0.94), 0.14 if side > 0 else math.pi - 0.14, 0.42, 0.22, 0.24, n_pts=6)
            _nido_ellipsoid_patch(body, (body_r * 0.76 * side, y_rump - 0.068, tz_rump - 0.014), (body_r * 0.52, body_r * 0.62, body_r * 0.56), 0.18 if side > 0 else math.pi - 0.18, 0.36, 0.32, 0.30, n_pts=6)
            _nido_ellipsoid_patch(body, (body_r * 0.70 * side, y_chest + 0.052, tz_chest - 0.016), (body_r * 0.44, body_r * 0.48, body_r * 0.46), -0.15 if side > 0 else math.pi + 0.15, 0.48, 0.32, 0.30, n_pts=6)

        # Crisp sleek dorsal spine row marching cleanly down neck, back & rump
        spine_specs = [
            ((0.0, y_chest - 0.04, tz_chest + body_r * 0.80), (0.0, y_chest + 0.04, tz_chest + body_r * 1.12), (0.0, y_chest + 0.11, tz_chest + body_r * 1.30), 0.044),
            ((0.0, y_chest + 0.06, tz_chest + body_r * 0.72), (0.0, y_chest + 0.14, tz_chest + body_r * 1.08), (0.0, y_chest + 0.22, tz_chest + body_r * 1.30), 0.054),
            ((0.0, y_mid - 0.04, (tz_chest + tz_rump) * 0.5 + body_r * 0.78), (0.0, y_mid + 0.05, (tz_chest + tz_rump) * 0.5 + body_r * 1.16), (0.0, y_mid + 0.14, (tz_chest + tz_rump) * 0.5 + body_r * 1.40), 0.058),
            ((0.0, y_mid + 0.12, tz_rump + body_r * 0.82), (0.0, y_mid + 0.21, tz_rump + body_r * 1.16), (0.0, y_mid + 0.30, tz_rump + body_r * 1.36), 0.052),
            ((0.0, y_rump - 0.05, tz_rump + body_r * 0.74), (0.0, y_rump + 0.03, tz_rump + body_r * 1.02), (0.0, y_rump + 0.11, tz_rump + body_r * 1.18), 0.042),
        ]
        for b, m, t, w in spine_specs:
            curved_blade(body, V(b), V(m), V(t), w, w * 0.86, w * 0.46, "main_hi", "main_dk", up_hint=V((1, 0, 0)))

    # --- Muscular sturdy 3-clawed limbs
    ly_f = y_chest + 0.072
    ly_r = y_rump - 0.082
    lx_sock_f = 0.190
    lx_out_f = 0.242
    lx_sock_r = 0.200
    lx_out_r = 0.258
    r_top = 0.084
    r_bot = 0.062
    top_z_f = tz_chest - 0.028
    top_z_r = tz_rump - 0.024
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, lx_sock_f, lx_out_f, ly_f, top_z_f, r_top, r_bot, "main", "main", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, lx_sock_r, lx_out_r, ly_r, top_z_r, r_top * 1.14, r_bot * 1.02, "main", "main", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    tail_len = 0.25
    with mat_slot(body, "matte"):
        body.cone((0.0, y_rump + 0.012, tz_rump - 0.032), (0.0, y_rump + 0.060 + tail_len, tz_rump + 0.050), 0.056, "main", segs=8, r_tip=0.010)

    bones = [
        ("Root", None, (0.0, y_mid, 0.14), (0.0, y_mid, (tz_rump + tz_chest) * 0.5)),
        ("Body", "Root", (0.0, y_mid, (tz_rump + tz_chest) * 0.5), (0.0, y_chest, tz_chest + 0.02)),
        ("Head", "Body", (0.0, y_chest, tz_chest + 0.02), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.03, tz_rump - 0.03), (0.0, y_rump + 0.060 + tail_len, tz_rump + 0.050)),
        ("Arm.L", "Body", (lx_sock_f * 1.05, ly_f, top_z_f), (lx_out_f, ly_f - 0.02, 0.03)),
        ("Arm.R", "Body", (-lx_sock_f * 1.05, ly_f, top_z_f), (-lx_out_f, ly_f - 0.02, 0.03)),
        ("Leg.L", "Root", (lx_sock_r * 1.05, ly_r, top_z_r), (lx_out_r, ly_r - 0.02, 0.03)),
        ("Leg.R", "Root", (-lx_sock_r * 1.05, ly_r, top_z_r), (-lx_out_r, ly_r - 0.02, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_nidoranf_v33(spec: dict):
    """Adorable crisp Gen-1 Nidoran♀ (#029) matching v44 nidoqueenjoe: cupped angular ears, buck teeth, flush spots, clawed baby-rhino paws."""
    body_r = 0.218
    head_c = (0.0, -0.250, 0.370)
    head_r = (0.172, 0.164, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#c2def8",
            "main_dk": "#4b79a8",
            "ear_in": "#1e5f74",
            "spot": "#2f648e",
            "teeth": "#f8f5ea",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )

    # --- Head: plump cheeks, cute muzzle below Joe's chin, buck-tooth incisors, cheek whisker-nubs, forehead spot & cupped angular ears
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Cute plump rounded baby-rhino muzzle cleanly sloping below Joe's chin (zero crease, zero face clipping)
        _snout_loft(
            body,
            hy,
            hz,
            (
                (0.015, -0.070, 0.122, 0.014, 0.056),
                (-0.068, -0.088, 0.098, 0.015, 0.044),
                (-0.130, -0.100, 0.068, 0.013, 0.032),
                (-0.172, -0.108, 0.036, 0.009, 0.018),
            ),
            pal_main="main",
            pal_hi="main_hi",
            pal_bot="hi",
        )
        for side in (1, -1):
            body.sphere((head_r[0] * 0.72 * side, hy - 0.018, hz - 0.030), 0.056, 0.058, 0.048, "main", segs=10, rings=5)
            # Cute swept-back cheek whisker-nubs integrated cleanly into cheeks
            for dz, dy, len_x, r_w in ((0.014, 0.008, 1.14, 0.018), (-0.014, 0.020, 1.08, 0.015)):
                curved_blade(
                    body,
                    V((head_r[0] * 0.60 * side, hy - 0.016 + dy, hz - 0.024 + dz)),
                    V((head_r[0] * 0.88 * side, hy + 0.028 + dy, hz - 0.020 + dz)),
                    V((head_r[0] * len_x * side, hy + 0.072 + dy, hz - 0.012 + dz)),
                    r_w * 1.4,
                    r_w,
                    r_w * 0.75,
                    "main_hi",
                    "main_dk",
                    up_hint=V((0.0, 0.0, 1.0)),
                )
        # Cute small crown horn nub deeply seated + flush dark-teal forehead spot
        body.cone(
            (0.0, hy - 0.012, hz + head_r[2] * 0.72),
            (0.0, hy - 0.052, hz + head_r[2] * 1.06),
            0.024,
            "main",
            segs=6,
            r_tip=0.004,
        )
        _nido_ellipsoid_patch(body, (0.0, hy, hz), head_r, -math.pi * 0.5, 1.05, 0.22, 0.17, n_pts=6)

        # Sculpted cupped angular powder-blue ears with clean dark-teal interiors deeply seated in skull
        ez0 = hz + head_r[2] * 0.28
        for side in (1, -1):
            _nido_cupped_ear(
                body,
                side,
                [
                    V((0.068 * side, hy + 0.015, ez0 - 0.020)),
                    V((0.145 * side, hy + 0.045, ez0 + 0.075)),
                    V((0.220 * side, hy + 0.080, ez0 + 0.175)),
                    V((0.275 * side, hy + 0.112, ez0 + 0.265)),
                    V((0.305 * side, hy + 0.135, ez0 + 0.335)),
                ],
                [0.056, 0.108, 0.122, 0.084, 0.016],
                [0.032, 0.034, 0.030, 0.022, 0.012],
                V((-0.14 * side, -0.95, 0.26)),
                V((0.060 * side, hy + 0.008, ez0 - 0.016)),
                V((0.124 * side, hy + 0.036, ez0 + 0.058)),
                (0.044, 0.038),
                pal_main="main",
                pal_hi="main_hi",
                pal_in="ear_in",
                pal_dk="main_dk",
                serrations=(),
            )

    # Cute tiny twin sculpted ivory buck-tooth incisors protruding cleanly below upper lip & Joe's chin (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.014 * side, hy - 0.168, hz - 0.098),
                (0.013 * side, hy - 0.178, hz - 0.132),
                (0.012, 0.009),
                "teeth",
                segs=4,
                r_tip=0.006,
            )

    # --- Compact plump baby-rhino torso + neck bridge + flush spots + subtle dorsal spine nubs
    body.tag = "body"
    tz = 0.232
    y_chest = -0.160
    y_mid = 0.070
    y_rump = 0.295
    segs_t = 20
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, y_rump + 0.050, tz - 0.022),
                (0.0, y_rump - 0.040, tz + 0.016),
                (0.0, y_mid, tz + 0.018),
                (0.0, y_chest + 0.036, tz + 0.014),
                (0.0, y_chest - 0.042, tz + 0.006),
            ],
            [
                (body_r * 0.56, body_r * 0.50),
                (body_r * 1.12, body_r * 1.02),
                (body_r * 1.06, body_r * 0.98),
                (body_r * 0.90, body_r * 0.85),
                (body_r * 0.72, body_r * 0.68),
            ],
            segs=segs_t,
            samples=4,
            ventral=(0, 0, -1),
            pal=lambda t, i: "hi" if (0.38 < t < 0.92 and core.ring_sym_dist(i, segs_t) <= 2) else "main",
            cs="main",
            ce="main",
        )
        tube(
            body,
            [(0.0, y_chest - 0.01, tz + 0.02), (0.0, (y_chest + hy) * 0.5, (tz + hz) * 0.5), (0.0, hy + 0.04, hz - 0.02)],
            [(body_r * 0.74, body_r * 0.70), (head_r[0] * 0.84, head_r[2] * 0.80), (head_r[0] * 0.76, head_r[2] * 0.72)],
            segs=12,
            samples=2,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
        for side in (1, -1):
            body.sphere((0.150 * side, y_rump - 0.055, tz - 0.010), 0.116, 0.132, 0.120, "main", segs=10, rings=6)
            body.sphere((0.132 * side, y_chest + 0.045, tz - 0.008), 0.090, 0.100, 0.092, "main", segs=9, rings=5)

            # Flush dark-teal flank, haunch & back spots conforming smoothly to body skin
            _nido_ellipsoid_patch(body, (0.0, y_mid, tz + 0.018), (body_r * 1.06, 0.21, body_r * 0.98), 0.12 if side > 0 else math.pi - 0.12, 0.44, 0.22, 0.24, n_pts=6)
            _nido_ellipsoid_patch(body, (0.150 * side, y_rump - 0.055, tz - 0.010), (0.116, 0.132, 0.120), 0.20 if side > 0 else math.pi - 0.20, 0.36, 0.34, 0.32, n_pts=6)
            _nido_ellipsoid_patch(body, (0.0, y_rump - 0.040, tz + 0.016), (body_r * 1.12, 0.18, body_r * 1.02), 0.45 if side > 0 else math.pi - 0.45, 0.88, 0.22, 0.20, n_pts=6)

        # Subtle crisp dorsal spine nubs marching neatly down the back
        spine_specs = [
            ((0.0, y_chest + 0.03, tz + body_r * 0.72), (0.0, y_chest + 0.08, tz + body_r * 0.98), (0.0, y_chest + 0.12, tz + body_r * 1.14), 0.034),
            ((0.0, y_mid - 0.03, tz + body_r * 0.82), (0.0, y_mid + 0.03, tz + body_r * 1.10), (0.0, y_mid + 0.08, tz + body_r * 1.28), 0.040),
            ((0.0, y_mid + 0.10, tz + body_r * 0.80), (0.0, y_mid + 0.16, tz + body_r * 1.06), (0.0, y_mid + 0.21, tz + body_r * 1.22), 0.036),
            ((0.0, y_rump - 0.04, tz + body_r * 0.72), (0.0, y_rump + 0.02, tz + body_r * 0.94), (0.0, y_rump + 0.07, tz + body_r * 1.08), 0.030),
        ]
        for b, m, t, w in spine_specs:
            curved_blade(body, V(b), V(m), V(t), w, w * 0.86, w * 0.44, "main_hi", "main_dk", up_hint=V((1, 0, 0)))

    # --- Sturdy clawed baby-rhino limbs & paws
    ly_f = y_chest + 0.052
    ly_r = y_rump - 0.068
    lx_sock_f = 0.145
    lx_out_f = 0.176
    lx_sock_r = 0.158
    lx_out_r = 0.192
    r_top = 0.064
    r_bot = 0.048
    top_z = tz - 0.024
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, lx_sock_f, lx_out_f, ly_f, top_z, r_top, r_bot, "main", "main", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, lx_sock_r, lx_out_r, ly_r, top_z, r_top * 1.10, r_bot, "main", "main", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.cone((0.0, y_rump + 0.015, tz - 0.01), (0.0, y_rump + 0.150, tz + 0.052), 0.046, "main", segs=8, r_tip=0.010)

    bones = [
        ("Root", None, (0.0, y_mid, 0.12), (0.0, y_mid, tz)),
        ("Body", "Root", (0.0, y_mid, tz), (0.0, y_chest, tz + 0.02)),
        ("Head", "Body", (0.0, y_chest, tz + 0.02), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.015, tz - 0.01), (0.0, y_rump + 0.150, tz + 0.052)),
        ("Arm.L", "Body", (lx_sock_f * 1.05, ly_f, top_z), (lx_out_f, ly_f - 0.02, 0.03)),
        ("Arm.R", "Body", (-lx_sock_f * 1.05, ly_f, top_z), (-lx_out_f, ly_f - 0.02, 0.03)),
        ("Leg.L", "Root", (lx_sock_r * 1.05, ly_r, top_z), (lx_out_r, ly_r - 0.02, 0.03)),
        ("Leg.R", "Root", (-lx_sock_r * 1.05, ly_r, top_z), (-lx_out_r, ly_r - 0.02, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


CUSTOM_BUILDERS = {
    "wartortlejoe": build_wartortle_b1a,
    "ivysaurjoe": build_ivysaur_b1a,
    "nidoranfjoe": build_nidoranf_v33,
    "nidorinajoe": build_nidoran_b1a,
    "charmeleonjoe": build_charmeleon_b1a,
    "caterpiejoe": build_caterpie_b1a,
    "metapodjoe": build_metapod_b1a,
    "butterfreejoe": build_butterfree_b1a,
    "kakunajoe": build_kakuna_b1a,
    "beedrilljoe": build_beedrill_b1a,
    "raticatejoe": build_raticate_b1a,
    "rattatajoe": build_rattata_b1a,
}
