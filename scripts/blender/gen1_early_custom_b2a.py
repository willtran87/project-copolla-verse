"""Dedicated v6 high-detail low-poly builders for early Gen-1 'joe' species (batch 2, slice b2a).

Species: clefablejoe, jigglypuffjoe, wigglytuffjoe, zubatjoe, golbatjoe, gloomjoe, vileplumejoe.
Exposes `CUSTOM_BUILDERS = {id: fn(spec)}` consumed by `blender.gen1_early_dispatch`.
"""

from __future__ import annotations

import math
import os
import sys

import bpy  # noqa: F401
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    _register_fx,
    arched_paw,
    bat_wing,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    mat_slot,
    neck_bridge,
    quad_leg,
    setup_late_creature,
)

V = Vector


# ======================================================================================
# Shared sculpting helpers
# ======================================================================================
def _sstep(a: float, b: float, x: float) -> float:
    if b == a:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def blob_loft(part: core.Part, ells, n_rings: int = 20, segs: int = 28, p: float = 10.0, pal=None, warp=None):
    """Smooth-union lathe of ellipsoids `(cx, cy, cz, rx, ry, rz)` as ONE seamless closed shell.

    pal(z, phi) -> palette name (phi = 0 at the front centre, +/-pi at the back).
    warp(z, phi) -> (sx, sy_front) scale of x and of the front (-Y) depth for dimples / plush bulges.
    """
    zmin = min(e[2] - e[5] for e in ells)
    zmax = max(e[2] + e[5] for e in ells)
    zs, rings = [], []
    for k in range(1, n_rings):
        z = zmin + (zmax - zmin) * (1.0 - math.cos(math.pi * k / n_rings)) / 2.0
        sx = sf = sb = 0.0
        for cx, cy, cz, erx, ery, erz in ells:
            t = (z - cz) / erz
            if abs(t) >= 1.0:
                continue
            f = math.sqrt(1.0 - t * t)
            sx += (erx * f) ** p
            sf += max(1e-4, ery * f - cy) ** p
            sb += max(1e-4, ery * f + cy) ** p
        if sx <= 0.0:
            continue
        rx, df, db = sx ** (1.0 / p), sf ** (1.0 / p), sb ** (1.0 / p)
        ring = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            c, s = math.cos(th), math.sin(th)
            phi = th + math.pi / 2
            if phi > math.pi:
                phi -= 2.0 * math.pi
            x = rx * c
            y = (df if s < 0 else db) * s
            if warp is not None:
                wx, wy = warp(z, phi)
                x *= wx
                if s < 0:
                    y *= wy
            ring.append(V((x, y, z)))
        zs.append(z)
        rings.append(ring)

    vr = [[part.vert(q) for q in r] for r in rings]
    thetas = [2.0 * math.pi * i / segs for i in range(segs)]

    def _pal(k, i):
        if pal is None:
            return "main"
        zm = 0.5 * (zs[k] + zs[k + 1])
        ph = (i + 0.5) * 2.0 * math.pi / segs
        if ph > math.pi:
            ph -= 2.0 * math.pi
        return pal(zm, ph)

    part.skin(vr, _pal, closed=True)
    lo = part.vert(V((0.0, 0.0, zmin)))
    hi = part.vert(V((0.0, 0.0, zmax)))
    base = pal(zs[0], 0.0) if pal else "main"
    top = pal(zs[-1], 0.0) if pal else "main"
    for i in range(segs):
        j = (i + 1) % segs
        part.face((vr[0][j], vr[0][i], lo), base)
        part.face((vr[-1][i], vr[-1][j], hi), top)
    return rings


def leaf_tube(
    part: core.Part,
    path,
    widths,
    thicks,
    pal_out: str,
    pal_in: str | None = None,
    trough: float = 0.0,
    hint=(0.0, -1.0, 0.0),
    tip_from: float | None = None,
    pal_tip: str | None = None,
    segs: int = 10,
    samples: int = 3,
    cap_start: bool = True,
):
    """Flattened tapered petal/ear/leaf tube. The +hint face is the 'inner' trough (pal_in)."""
    pts = core.catmull([V(q) for q in path], samples=samples)
    ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=samples)
    ts = core.catmull([V((t, 0.0, 0.0)) for t in thicks], samples=samples)
    m = len(pts)
    hint = V(hint).normalized()
    rings = []
    prev_v = hint
    for i, c in enumerate(pts):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        tan.normalize()
        u = tan.cross(prev_v)
        if u.length < 1e-4:
            u = tan.cross(hint)
        u.normalize()
        v = u.cross(tan).normalized()
        prev_v = v
        w, th = max(1e-4, ws[i].x), max(1e-4, ts[i].x)
        tr = trough * min(1.0, th / max(1e-4, thicks[0]))
        ring = []
        for j in range(segs):
            a = 2.0 * math.pi * j / segs
            sa = math.sin(a)
            if sa > 0:
                vv = th * 0.5 * sa - tr * sa * sa
            else:
                vv = th * sa
            ring.append(c + u * (w * math.cos(a)) + v * vv)
        rings.append(ring)
    pal_in = pal_in or pal_out
    front = set(range(1, segs // 2 - 1))
    tip_k = int(tip_from * (m - 1)) if tip_from is not None else None

    def _p(k, j):
        tipped = tip_k is not None and k >= tip_k
        if j in front:
            return (pal_tip or pal_in) if tipped else pal_in
        return (pal_tip or pal_out) if tipped else pal_out

    vr = [[part.vert(q) for q in r] for r in rings]
    part.skin(vr, _p, closed=True)
    if cap_start:
        part.face(vr[0][::-1], pal_out)
    tip = part.vert(pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.01)
    last_pal = pal_tip or pal_out
    for j in range(segs):
        part.face((vr[-1][j], vr[-1][(j + 1) % segs], tip), last_pal)
    return pts


def spiral_curl(part: core.Part, P, N, up, r0: float, turns: float, tube_r: float, pal: str, sgn: float = 1.0, lift: float = 0.008, segs: int = 8):
    """Raised spiral lock seated flush on a surface at point P with outward normal N (forehead curl)."""
    P, N = V(P), V(N).normalized()
    u = (V(up) - N * V(up).dot(N)).normalized()
    w = N.cross(u).normalized()
    pts, rad = [], []
    n = 22
    for i in range(n + 1):
        t = i / n
        a = math.pi * 0.35 + sgn * turns * 2.0 * math.pi * t
        r = r0 * (1.0 - 0.82 * t)
        pts.append(P + N * (lift + 0.012 * (1.0 - t)) + u * (math.cos(a) * r) + w * (math.sin(a) * r))
        rad.append(tube_r * (0.65 + 0.35 * math.sin(math.pi * min(1.0, t * 1.15 + 0.15))) * (1.0 - 0.30 * t))
    catmull_tube(part, pts, [(r, r * 0.85) for r in rad], segs=segs, samples=1, pal_fn=pal, cap_start=pal, cap_end=pal, up_hint=N)


def disc_on_surface(part: core.Part, P, N, r1: float, r2: float, pal: str, h: float = 0.010, segs: int = 7):
    P, N = V(P), V(N).normalized()
    part.cone(P - N * 0.004, P + N * h, (r1, r2), pal, segs=segs, up_hint=V((0.0, 0.0, 1.0)), r_tip=(r1 * 0.62, r2 * 0.62))


def grid_slab(part: core.Part, G, off, pal_top: str, pal_bot: str, pal_rim: str | None = None):
    """Closed thin slab from a quad grid G[u][v] of Vectors offset by `off` (rim = pal_rim)."""
    pal_rim = pal_rim or pal_top
    off = V(off)
    nu, nv = len(G), len(G[0])
    top = [[part.vert(G[u][v]) for v in range(nv)] for u in range(nu)]
    bot = [[part.vert(G[u][v] + off) for v in range(nv)] for u in range(nu)]
    for u in range(nu - 1):
        for v in range(nv - 1):
            part.face((top[u][v], top[u + 1][v], top[u + 1][v + 1], top[u][v + 1]), pal_top)
            part.face((bot[u][v + 1], bot[u + 1][v + 1], bot[u + 1][v], bot[u][v]), pal_bot)
    for u in range(nu - 1):
        part.face((top[u][0], bot[u][0], bot[u + 1][0], top[u + 1][0]), pal_rim)
        part.face((top[u + 1][nv - 1], bot[u + 1][nv - 1], bot[u][nv - 1], top[u][nv - 1]), pal_rim)
    for v in range(nv - 1):
        part.face((top[0][v + 1], bot[0][v + 1], bot[0][v], top[0][v]), pal_rim)
        part.face((top[nu - 1][v], bot[nu - 1][v], bot[nu - 1][v + 1], top[nu - 1][v + 1]), pal_rim)


def mk_bones(extra: list | None = None, hip_z=0.22, top_z=0.62, head=(0.0, 0.0, 0.8), arm_l=((0.3, 0, 0.4), (0.4, -0.1, 0.4)), leg_x=0.15, tail=((0, 0.3, 0.2), (0, 0.45, 0.25))):
    s = lambda p: (-p[0], p[1], p[2])  # noqa: E731
    b = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, top_z)),
        ("Head", "Body", (0.0, -0.02, top_z), head),
        ("Tail", "Body", tail[0], tail[1]),
        ("Arm.L", "Body", arm_l[0], arm_l[1]),
        ("Arm.R", "Body", s(arm_l[0]), s(arm_l[1])),
        ("Leg.L", "Root", (leg_x, -0.05, hip_z * 0.7), (leg_x, -0.09, 0.02)),
        ("Leg.R", "Root", (-leg_x, -0.05, hip_z * 0.7), (-leg_x, -0.09, 0.02)),
    ]
    return b + (extra or [])


def stub_arm(part: core.Part, side: int, tag: str, sh, el, hand, r_sh: float, r_hand: float, pal: str, pal_hand: str | None = None):
    part.tag = tag
    sh, el, hand = [V((q[0] * side, q[1], q[2])) for q in (sh, el, hand)]
    part.sphere(sh, r_sh * 1.1, r_sh * 1.1, r_sh * 1.05, pal, segs=10, rings=6)
    catmull_tube(part, [sh, el, hand], [(r_sh, r_sh * 0.95), ((r_sh + r_hand) * 0.52, (r_sh + r_hand) * 0.5), (r_hand, r_hand * 0.95)], segs=8, samples=2, pal_fn=pal, cap_start=pal, cap_end=pal)
    part.sphere(hand, r_hand * 1.18, r_hand * 1.14, r_hand * 1.08, pal_hand or pal, segs=9, rings=5)


def pad_foot(part: core.Part, side: int, tag: str, x: float, y: float, rx: float, ry: float, rz: float, pal: str, pal_toe: str | None = None):
    part.tag = tag
    c = V((x * side, y, rz))
    part.sphere(c, rx, ry, rz, pal, segs=10, rings=5)
    if pal_toe:
        for dx in (-0.45, 0.45):
            part.sphere(V((c.x + dx * rx, y - ry * 0.72, rz * 0.62)), rx * 0.34, ry * 0.30, rz * 0.62, pal_toe, segs=7, rings=4)


# ======================================================================================
# Jigglypuff / Wigglytuff / Clefable (pink 'puff' family: seamless egg body + flush Joe face)
# ======================================================================================
def build_jigglypuff(spec: dict):
    # Plump jewel-faceted Gen-1 Jigglypuff balloon body (18-seg x 11-ring),
    # 3D sculpted triangular cat-ears with recessed charcoal inner hollows,
    # lush spiraling forehead hair-curl, forward-reaching stubby arms & rounded oval feet.
    c = (0.0, 0.0, 0.405)
    r = (0.380, 0.352, 0.356)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#43313d", "curl": "#fbb9d2"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r[0] + 0.006, r[1] + 0.006, r[2] + 0.006),
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    lat_degs = (-75.0, -60.0, -45.0, -30.0, -15.0, 0.0, 15.0, 30.0, 45.0, 60.0, 75.0)
    jig_sec = core.Sec(
        [
            (
                c[2] + r[2] * math.sin(math.radians(a)),
                0.0,
                r[0] * math.cos(math.radians(a)),
                r[1] * math.cos(math.radians(a)),
                (r[1] + 0.008) * math.cos(math.radians(a)),
            )
            for a in lat_degs
        ],
        pf=0.96,
        pb=1.02,
    )
    with mat_slot(body, "matte"):
        body.loft([jig_sec.ring(z, 18) for z in jig_sec.z], lambda _k, _i: "main", cap_start="main", cap_end="main")

    # Sculpted 3D triangular cat-ears deeply rooted into crown with pointed dark-charcoal inner pockets
    body.tag = "body"
    ear_segs = 16
    ear_front = core.ring_front_set(ear_segs, 2)
    ear_pts = [
        ((0.168, 0.010, 0.565), 0.150, 0.094, 0.0),
        ((0.222, -0.004, 0.658), 0.138, 0.082, 0.34),
        ((0.282, -0.016, 0.752), 0.106, 0.062, 0.36),
        ((0.340, -0.026, 0.830), 0.062, 0.038, 0.30),
        ((0.368, -0.032, 0.866), 0.032, 0.022, 0.16),
        ((0.382, -0.035, 0.884), 0.014, 0.012, 0.0),
    ]
    with mat_slot(body, "matte"):
        for side in (1, -1):
            rings = []
            for k, (pt, w, th, cup_k) in enumerate(ear_pts):
                p_cur = V((pt[0] * side, pt[1], pt[2]))
                p_prev_pt = ear_pts[max(0, k - 1)][0]
                p_next_pt = ear_pts[min(len(ear_pts) - 1, k + 1)][0]
                p_prev = V((p_prev_pt[0] * side, p_prev_pt[1], p_prev_pt[2]))
                p_next = V((p_next_pt[0] * side, p_next_pt[1], p_next_pt[2]))
                tan = (p_next - p_prev).normalized()
                u = tan.cross(V((0.0, -1.0, 0.0)))
                if u.length < 1e-4:
                    u = V((1.0, 0.0, 0.0))
                u.normalize()
                v = u.cross(tan).normalized()
                if v.y > 0:
                    v = -v
                    u = -u
                ring = []
                for i in range(ear_segs):
                    a = 2.0 * math.pi * i / ear_segs
                    ca, sa = math.cos(a), math.sin(a)
                    cup = -cup_k * th * ca if ca > 0 else 0.0
                    ring.append(p_cur + u * (w * sa) + v * (th * ca + cup))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, i, fs=ear_front: "earin" if (k in (1, 2, 3) and i in fs) else "main",
                closed=True,
                cap_start="main",
                cap_end="main",
            )

    # Lush sculpted 3D spiraling forehead hair-curl arching cleanly above Joe's brow (zero face clipping)
    with mat_slot(body, "matte"):
        curl_pts = [
            V((0.015, -0.045, 0.730)),
            V((-0.025, -0.155, 0.778)),
            V((-0.075, -0.228, 0.762)),
            V((-0.095, -0.255, 0.710)),
            V((-0.048, -0.272, 0.664)),
            V((0.032, -0.270, 0.666)),
            V((0.074, -0.250, 0.708)),
            V((0.055, -0.242, 0.752)),
            V((0.005, -0.255, 0.758)),
            V((-0.022, -0.265, 0.724)),
        ]
        curl_rads = [
            (0.050, 0.046),
            (0.058, 0.052),
            (0.058, 0.052),
            (0.054, 0.048),
            (0.048, 0.044),
            (0.044, 0.040),
            (0.040, 0.036),
            (0.034, 0.032),
            (0.028, 0.026),
            (0.022, 0.022),
        ]
        catmull_tube(body, curl_pts, curl_rads, segs=9, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    # Cute forward-reaching stubby arms & plump rounded oval pink feet
    stub_arm(body, 1, "arm_l", (0.318, -0.055, 0.365), (0.388, -0.135, 0.340), (0.428, -0.195, 0.315), 0.070, 0.050, "main")
    stub_arm(body, -1, "arm_r", (0.318, -0.055, 0.365), (0.388, -0.135, 0.340), (0.428, -0.195, 0.315), 0.070, 0.050, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.145, -0.140, 0.088, 0.132, 0.056, "main", None)
    body.tag = "tail"
    body.sphere((0.0, 0.295, 0.24), 0.032, 0.032, 0.032, "main", segs=6, rings=4)

    bones = mk_bones(
        hip_z=0.22,
        top_z=0.58,
        head=(0.0, 0.0, 0.88),
        arm_l=((0.318, -0.055, 0.365), (0.428, -0.195, 0.315)),
        leg_x=0.145,
        tail=((0.0, 0.28, 0.24), (0.0, 0.35, 0.25)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.24, 0.405))


def build_wigglytuff(spec: dict):
    # Plump jewel-faceted pear-shaped Gen-1 Wigglytuff (18-seg x 11-ring) with flush snow-white belly,
    # plush sweeping forehead hair curl tuft, and thick rounded pink bunny ears with dark-brown hollows.
    head_c = (0.0, -0.040, 0.565)
    head_r = (0.292, 0.270, 0.242)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#4c2836", "curl": "#f7b4cc", "belly_white": "#fcf8fa"},
        face_mode="flush",
        flush_c=head_c,
        flush_r=(head_r[0] + 0.006, head_r[1] + 0.006, head_r[2] + 0.006),
        flush_scale=(0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    wig_sec = core.Sec(
        [
            (0.055, 0.020, 0.215, 0.200, 0.210),
            (0.110, 0.018, 0.326, 0.290, 0.288),
            (0.185, 0.010, 0.378, 0.332, 0.316),
            (0.275, 0.000, 0.374, 0.326, 0.312),
            (0.360, -0.010, 0.346, 0.302, 0.292),
            (0.430, -0.022, 0.318, 0.280, 0.274),
            (0.520, -0.036, 0.296, 0.272, 0.260),
            (0.605, -0.042, 0.284, 0.266, 0.250),
            (0.688, -0.036, 0.250, 0.234, 0.226),
            (0.758, -0.026, 0.182, 0.170, 0.168),
            (0.808, -0.016, 0.095, 0.090, 0.090),
        ],
        pf=0.96,
        pb=1.02,
    )
    belly_bands = {
        1: core.ring_front_set(18, 2),
        2: core.ring_front_set(18, 3),
        3: core.ring_front_set(18, 3),
        4: core.ring_front_set(18, 2),
    }

    def wpal(k, i):
        return "belly_white" if i in belly_bands.get(k, ()) else "main"

    with mat_slot(body, "matte"):
        body.loft([wig_sec.ring(z, 18) for z in wig_sec.z], wpal, cap_start="main", cap_end="main")

    body.tag = "body"
    # Tall plump sculpted bunny ears rooted deeply in crown with clean dark-brown oval inner hollows
    ear_segs = 16
    ear_front = core.ring_front_set(ear_segs, 2)
    ear_pts = [
        ((0.128, -0.018, 0.675), 0.104, 0.080, 0.0),
        ((0.168, -0.020, 0.765), 0.114, 0.078, 0.30),
        ((0.220, -0.024, 0.885), 0.118, 0.072, 0.35),
        ((0.278, -0.030, 1.010), 0.106, 0.058, 0.36),
        ((0.334, -0.036, 1.120), 0.076, 0.042, 0.28),
        ((0.362, -0.040, 1.168), 0.046, 0.028, 0.16),
        ((0.378, -0.042, 1.195), 0.020, 0.015, 0.0),
    ]
    with mat_slot(body, "matte"):
        for side in (1, -1):
            rings = []
            for k, (pt, w, th, cup_k) in enumerate(ear_pts):
                p_cur = V((pt[0] * side, pt[1], pt[2]))
                p_prev_pt = ear_pts[max(0, k - 1)][0]
                p_next_pt = ear_pts[min(len(ear_pts) - 1, k + 1)][0]
                p_prev = V((p_prev_pt[0] * side, p_prev_pt[1], p_prev_pt[2]))
                p_next = V((p_next_pt[0] * side, p_next_pt[1], p_next_pt[2]))
                tan = (p_next - p_prev).normalized()
                u = tan.cross(V((0.0, -1.0, 0.0)))
                if u.length < 1e-4:
                    u = V((1.0, 0.0, 0.0))
                u.normalize()
                v = u.cross(tan).normalized()
                if v.y > 0:
                    v = -v
                    u = -u
                ring = []
                for i in range(ear_segs):
                    a = 2.0 * math.pi * i / ear_segs
                    ca, sa = math.cos(a), math.sin(a)
                    cup = -cup_k * th * ca if ca > 0 else 0.0
                    ring.append(p_cur + u * (w * sa) + v * (th * ca + cup))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, i, fs=ear_front: "earin" if (k in (1, 2, 3, 4) and i in fs) else "main",
                closed=True,
                cap_start="main",
                cap_end="main",
            )

    # Lush sculpted double-wave spiraling forehead curl tuft cleanly above Joe's brow
    with mat_slot(body, "matte"):
        tuft_pts = [
            V((0.030, -0.050, 0.775)),
            V((-0.015, -0.155, 0.822)),
            V((-0.095, -0.215, 0.805)),
            V((-0.120, -0.238, 0.750)),
            V((-0.055, -0.258, 0.718)),
            V((0.045, -0.255, 0.720)),
            V((0.098, -0.228, 0.760)),
            V((0.068, -0.222, 0.802)),
            V((0.002, -0.236, 0.804)),
            V((-0.028, -0.248, 0.768)),
        ]
        tuft_rads = [
            (0.052, 0.048),
            (0.060, 0.054),
            (0.060, 0.054),
            (0.054, 0.048),
            (0.048, 0.044),
            (0.044, 0.040),
            (0.040, 0.036),
            (0.034, 0.032),
            (0.028, 0.026),
            (0.022, 0.022),
        ]
        catmull_tube(body, tuft_pts, tuft_rads, segs=9, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    # Cute forward-angled stubby arms & plump oval feet
    stub_arm(body, 1, "arm_l", (0.295, -0.040, 0.375), (0.375, -0.125, 0.345), (0.425, -0.185, 0.320), 0.072, 0.052, "main")
    stub_arm(body, -1, "arm_r", (0.295, -0.040, 0.375), (0.375, -0.125, 0.345), (0.425, -0.185, 0.320), 0.072, 0.052, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.152, -0.130, 0.092, 0.142, 0.054, "main", "belly_white")
    body.tag = "tail"
    body.sphere((0.0, 0.318, 0.165), 0.060, 0.060, 0.054, "main", segs=8, rings=4)

    bones = mk_bones(
        hip_z=0.18,
        top_z=0.58,
        head=(0.0, -0.02, 0.98),
        arm_l=((0.295, -0.040, 0.375), (0.425, -0.185, 0.320)),
        leg_x=0.152,
        tail=((0.0, 0.28, 0.165), (0.0, 0.38, 0.175)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.28, 0.565))


def build_clefable(spec: dict):
    # Adorable, graceful, plush rosy-pink Gen-1 Clefable moon-fairy in crisp flat-shaded low-poly facets:
    # smooth plump rounded pear-shaped body, lush curled forehead bangs swirl, tall curved dark-brown-tipped
    # pointed ears, sculpted 3-lobed scalloped fairy wings fanning behind back, lively reaching 3-fingered hands,
    # sturdy feet, and a grand plump tightly-curled spiral pink tail.
    head = (0.0, -0.022, 0.645, 0.258, 0.238, 0.232)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tip": "#4a3a3f", "wing2": "#c6708e", "foot": "#f9f1f4"},
        face_mode="flush",
        flush_c=head[:3],
        flush_r=(head[3] + 0.006, head[4] + 0.006, head[5] + 0.006),
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.012,
    )
    body.tag = "body"

    def _spiral_bangs(
        base_pt: Vector,
        coil_center: Vector,
        u_vec: Vector,
        v_vec: Vector,
        r0: float,
        r_end: float,
        turns: float,
        rad_base: float,
        rad_peak: float,
        rad_tip: float,
        pal_k: str,
        segs: int = 9,
    ):
        u_n = u_vec.normalized()
        v_n = v_vec.normalized()
        n_steps = 16
        pts = [base_pt]
        rads = [(rad_base, rad_base * 0.92)]
        for i in range(n_steps + 1):
            t = i / n_steps
            ang = math.pi * 1.15 - turns * 2.0 * math.pi * t
            r = r0 * ((r_end / max(1e-4, r0)) ** (t ** 1.06))
            p = coil_center + u_n * (math.cos(ang) * r) + v_n * (math.sin(ang) * r)
            pts.append(p)
            swell = math.sin(math.pi * min(1.0, t * 0.92 + 0.10))
            rr = rad_base * (1.0 - t) + rad_peak * swell * 0.88 + rad_tip * t
            rads.append((rr, rr * 0.90))
        catmull_tube(
            body,
            pts,
            rads,
            segs=segs,
            samples=2,
            pal_fn=pal_k,
            cap_start=pal_k,
            cap_end=pal_k,
            up_hint=u_n.cross(v_n),
        )
        body.sphere(pts[-1], rad_tip * 1.08, rad_tip * 1.08, rad_tip * 1.08, pal_k, segs=6, rings=4)

    def _scalloped_wing_lobe(p_root: Vector, p_mid: Vector, p_tip: Vector, w_mid: float, w_tip: float, thick: float, side: int):
        # Closed plump scalloped fairy-wing petal lobe with beveled edges and front/back rosy wing shading
        pts = core.catmull([p_root, p_mid, p_tip], samples=3)
        m = len(pts)
        rings = []
        n_seg = 10
        for i, c in enumerate(pts):
            t = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u, v = core.ortho_frame(tan, V((0.0, -1.0, 0.0)))
            # Broaden smoothly into a plump rounded scalloped fairy-wing petal lobe
            env = math.sin(math.pi * (0.16 + 0.78 * t)) ** 0.62
            w = max(0.020, w_mid * env + w_tip * (1.0 - t) * 0.25)
            th = max(0.010, thick * (0.58 + 0.42 * env))
            ring = []
            for j in range(n_seg):
                a = 2.0 * math.pi * j / n_seg
                ring.append(c + u * (w * math.cos(a)) + v * (th * math.sin(a)))
            rings.append(ring)

        def _w_pal(_k, j):
            # Front (-Y facing) uses luminous rosy "wing"; rear uses richer shaded "wing2"
            return "wing" if j in (0, 1, 2, 8, 9) else "wing2"

        vr = body.loft(rings, _w_pal, closed=True, cap_start="wing", cap_end="wing")
        tan_end = (pts[-1] - pts[-2]).normalized()
        u_end, v_end = core.ortho_frame(tan_end, V((0.0, -1.0, 0.0)))
        tip_c = pts[-1] + tan_end * 0.008
        body.sphere(tip_c, w_tip * 0.62, thick * 0.56, w_tip * 0.62, "wing", segs=8, rings=4)

    # --- 1. Plush, smooth, plump pear-shaped rosy-pink torso + rounded moon-fairy cranium (12 rings x 18 segs) ---
    clef_sec = core.Sec(
        [
            (0.10, 0.022, 0.205, 0.188, 0.198),
            (0.16, 0.028, 0.285, 0.246, 0.260),
            (0.24, 0.030, 0.334, 0.286, 0.298),
            (0.33, 0.025, 0.340, 0.292, 0.302),
            (0.42, 0.016, 0.322, 0.274, 0.284),
            (0.51, 0.004, 0.296, 0.252, 0.260),
            (0.60, -0.014, 0.272, 0.244, 0.246),
            (0.68, -0.022, 0.256, 0.236, 0.234),
            (0.76, -0.022, 0.226, 0.208, 0.206),
            (0.83, -0.018, 0.168, 0.156, 0.156),
            (0.87, -0.015, 0.095, 0.088, 0.088),
        ],
        pf=0.98,
        pb=1.02,
    )
    with mat_slot(body, "matte"):
        body.loft([clef_sec.ring(z, 18) for z in clef_sec.z], lambda _k, _i: "main", closed=True, cap_start="main", cap_end="main")

        # --- 2. Tall expressive curved dark-brown-tipped pointed ears deeply seated in skull ---
        for side in (1, -1):
            ear_path = [
                V((0.120 * side, 0.004, 0.72)),
                V((0.205 * side, 0.002, 0.85)),
                V((0.305 * side, -0.006, 0.99)),
                V((0.405 * side, -0.016, 1.11)),
                V((0.475 * side, -0.024, 1.18)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.108, 0.094, 0.068, 0.038, 0.011],
                [0.064, 0.052, 0.038, 0.022, 0.008],
                "main",
                "wing2",
                trough=0.012,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.73,
                pal_tip="tip",
                segs=10,
                samples=3,
            )

        # --- 3. Lush curled spiraling forehead bangs swirl oriented cleanly in front view ---
        curl_root = V((0.0, -0.145, 0.818))
        body.sphere(curl_root, 0.068, 0.058, 0.048, "main", segs=9, rings=5)
        u_curl = V((0.96, -0.28, 0.0)).normalized()
        v_curl = V((0.0, 0.24, 0.97)).normalized()
        _spiral_bangs(
            curl_root + V((-0.02, -0.01, -0.008)),
            V((0.006, -0.172, 0.878)),
            u_curl,
            v_curl,
            r0=0.072,
            r_end=0.012,
            turns=1.42,
            rad_base=0.036,
            rad_peak=0.042,
            rad_tip=0.015,
            pal_k="main",
            segs=9,
        )

    # --- 4. Lively plump reaching arms seated in shoulders + crisp 3-fingered hands ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        stub_arm(body, side, tag, (0.262, -0.015, 0.49), (0.39, -0.08, 0.56), (0.47, -0.14, 0.62), 0.082, 0.058, "main", "main")
        body.tag = tag
        hd = V((0.47 * side, -0.14, 0.62))
        with mat_slot(body, "matte"):
            for dx, dy, dz in ((-0.024, -0.018, 0.042), (0.016, -0.022, 0.046), (0.042, -0.012, 0.014)):
                tip_f = hd + V((dx * side, dy, dz))
                body.cone(hd, tip_f, 0.022, "main", segs=6, r_tip=0.010)
                body.sphere(tip_f, 0.011, 0.011, 0.011, "main", segs=6, rings=3)

    # --- 5. Sculpted 3-lobed scalloped rosy-pink fairy wings fanning gracefully behind the back ---
    body.tag = "body"
    for side in (1, -1):
        with mat_slot(body, "matte"):
            w_root = V((0.125 * side, 0.215, 0.52))
            body.sphere(w_root, 0.078, 0.054, 0.092, "wing", segs=9, rings=5)
            # Top, middle, and bottom rounded scalloped lobes fanning backward & outward
            _scalloped_wing_lobe(
                w_root + V((0.02 * side, 0.01, 0.03)),
                V((0.26 * side, 0.30, 0.66)),
                V((0.42 * side, 0.37, 0.76)),
                w_mid=0.084,
                w_tip=0.036,
                thick=0.026,
                side=side,
            )
            _scalloped_wing_lobe(
                w_root + V((0.03 * side, 0.02, 0.00)),
                V((0.29 * side, 0.33, 0.54)),
                V((0.47 * side, 0.40, 0.57)),
                w_mid=0.092,
                w_tip=0.040,
                thick=0.028,
                side=side,
            )
            _scalloped_wing_lobe(
                w_root + V((0.02 * side, 0.01, -0.04)),
                V((0.25 * side, 0.30, 0.42)),
                V((0.39 * side, 0.36, 0.38)),
                w_mid=0.076,
                w_tip=0.034,
                thick=0.024,
                side=side,
            )

    # --- 6. Plump sturdy legs seated cleanly in pelvis + padded 2-toed feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [(V((0.150 * side, -0.035, 0.22)), 0.090), (V((0.154 * side, -0.080, 0.05)), 0.078)],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
            )
        pad_foot(body, side, tag, 0.154, -0.105, 0.098, 0.130, 0.046, "main", "foot")

    # --- 7. Grand plump tightly-curled spiral pink tail centered cleanly behind lower back ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        t_root = V((0.0, 0.19, 0.22))
        body.sphere(t_root, 0.102, 0.098, 0.096, "main", segs=9, rings=5)
        t_center = V((0.0, 0.39, 0.35))
        t_pts = [t_root, V((0.0, 0.32, 0.21))]
        t_rads = [(0.110, 0.105), (0.116, 0.110)]
        n_tail = 16
        for i in range(n_tail + 1):
            t = i / n_tail
            ang = -math.pi * 0.55 + 1.45 * 2.0 * math.pi * t
            r = 0.165 * (0.16 ** (t ** 1.08))
            p = t_center + V((0.0, math.cos(ang) * r, math.sin(ang) * r))
            t_pts.append(p)
            rr = 0.114 * (1.0 - 0.72 * t)
            t_rads.append((rr, rr * 0.94))
        catmull_tube(
            body,
            t_pts,
            t_rads,
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        body.sphere(t_pts[-1], 0.034, 0.034, 0.034, "main", segs=7, rings=4)

    bones = mk_bones(
        hip_z=0.22,
        top_z=0.645,
        head=(0.0, 0.0, 1.04),
        arm_l=((0.262, -0.015, 0.49), (0.47, -0.14, 0.62)),
        leg_x=0.150,
        tail=((0.0, 0.19, 0.22), (0.0, 0.46, 0.42)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.25, 0.645))


def build_vulpix(spec: dict):
    # Dainty, graceful, sleek rust-orange quadruped fox with slender limbs & chocolate paws,
    # soft cream chest ruff, alert pointed fox ears, 3-curl spiraling chestnut-auburn bangs tuft,
    # and 6 lush plump curled spiraling chestnut-orange fox tails fanning behind haunches.
    head_c = (0.0, -0.28, 0.48)
    head_r = (0.166, 0.152, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream": "#f4e5cc",
            "paw": "#6b2919",
            "bang": "#c8542a",
            "tail_o": "#e47a3a",
            "tail_hi": "#f29d55",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _spiral_curl_tube(
        base_pt: Vector,
        coil_center: Vector,
        u_vec: Vector,
        v_vec: Vector,
        r0: float,
        r_end: float,
        turns: float,
        rad_base: float,
        rad_peak: float,
        rad_tip: float,
        pal_fn,
        cap_start: str,
        cap_end: str,
        segs: int = 9,
    ):
        u_n = u_vec.normalized()
        v_n = v_vec.normalized()
        n_steps = 14
        pts = [base_pt]
        rads = [(rad_base, rad_base * 0.94)]
        for i in range(n_steps + 1):
            t = i / n_steps
            ang = math.pi * 1.15 - turns * 2.0 * math.pi * t
            r = r0 * ((r_end / max(1e-4, r0)) ** (t ** 1.08))
            p = coil_center + u_n * (math.cos(ang) * r) + v_n * (math.sin(ang) * r)
            pts.append(p)
            swell = math.sin(math.pi * min(1.0, t * 0.92 + 0.10))
            rr = rad_base * (1.0 - t) + rad_peak * swell * 0.85 + rad_tip * t
            rads.append((rr, rr * 0.92))
        catmull_tube(
            body,
            pts,
            rads,
            segs=segs,
            samples=2,
            pal_fn=pal_fn,
            cap_start=cap_start,
            cap_end=cap_end,
            up_hint=u_n.cross(v_n),
        )
        body.sphere(pts[-1], rad_tip * 1.05, rad_tip * 1.05, rad_tip * 1.05, cap_end, segs=6, rings=4)

    # --- Head: dainty fox cheeks, deeply rooted alert pointed ears, 3-curl spiraling chestnut-auburn bangs ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.088 * side, head_c[1] - 0.015, head_c[2] - 0.045), 0.056, 0.056, 0.044, "main", segs=9, rings=5)
            # Alert pointed fox ears with dark chocolate-brown inner hollows, deeply seated in skull
            ear_path = [
                V((0.082 * side, head_c[1] + 0.018, head_c[2] + 0.082)),
                V((0.152 * side, head_c[1] + 0.026, head_c[2] + 0.180)),
                V((0.218 * side, head_c[1] + 0.034, head_c[2] + 0.268)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.068, 0.058, 0.013],
                [0.032, 0.024, 0.009],
                "main",
                "inner",
                trough=0.018,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.72,
                pal_tip="dark",
                segs=10,
                samples=3,
            )

        # Iconic 3-curl spiraling rich chestnut-auburn bangs tuft swirling atop forehead above Joe's face
        scalp_root = V((0.0, head_c[1] + 0.012, head_c[2] + head_r[2] * 0.74))
        body.sphere(scalp_root, 0.094, 0.086, 0.052, "bang", segs=10, rings=5)
        # Center main spiral curl + left/right angled spiral curls: yawed ~55 deg so spiral coil reads unmistakably from FRONT and 3/4 views!
        curl_specs = (
            (1.0,  0.000,  0.004, 0.168, 0.058, 0.012, 0.036, 0.044, 0.015, 1.35, 58.0),
            (1.0,  0.056,  0.018, 0.146, 0.046, 0.010, 0.029, 0.035, 0.013, 1.28, 46.0),
            (-1.0, -0.056, 0.018, 0.146, 0.046, 0.010, 0.029, 0.035, 0.013, 1.28, -46.0),
        )
        for s_dir, ox, oy_off, oz_coil, r0, r_end, rb, rp, rt, turns, yaw_deg in curl_specs:
            b_pt = scalp_root + V((ox * 0.45, -0.010 + oy_off, -0.008))
            c_pt = V((head_c[0] + ox * 1.15, head_c[1] - 0.012 + oy_off, head_c[2] + oz_coil))
            yaw = math.radians(yaw_deg)
            u_v = V((math.sin(yaw), -math.cos(yaw), 0.0))
            v_v = V((0.16 * s_dir, 0.0, 1.0)).normalized()
            _spiral_curl_tube(
                b_pt,
                c_pt,
                u_v,
                v_v,
                r0,
                r_end,
                turns,
                rb,
                rp,
                rt,
                lambda k, _i: "tail_o" if k >= 20 else "bang",
                "bang",
                "tail_o",
                segs=8,
            )

    # --- Sleek dainty rust-orange fox torso + arched neck + soft cream chest ruff ---
    body.tag = "body"
    tz = 0.310
    segs = 14
    rows = [
        (-0.21, tz + 0.030, 0.106, 0.106),
        (-0.14, tz + 0.012, 0.138, 0.134),
        (-0.02, tz - 0.006, 0.128, 0.122),
        (0.11, tz + 0.002, 0.130, 0.124),
        (0.21, tz + 0.012, 0.136, 0.130),
        (0.28, tz + 0.016, 0.096, 0.096),
    ]
    rings = []
    for cy, cz, rx, rz in rows:
        pts = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            pts.append(V((rx * math.sin(a), cy, cz - rz * math.cos(a))))
        rings.append(pts)

    def _fox_pal(k, i):
        return "cream" if (i in core.ring_front_set(segs, 2) and k in (0, 1, 2, 3)) else "main"

    with mat_slot(body, "matte"):
        body.loft(rings, _fox_pal, closed=True, cap_start="cream", cap_end="main")
        # Graceful arched fox neck bridging cleanly into skull
        catmull_tube(
            body,
            [V((0.0, -0.17, tz + 0.04)), V((0.0, -0.23, tz + 0.10)), V((0.0, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.28))],
            [(0.106, 0.104), (0.090, 0.088), (0.084, 0.082)],
            segs=12,
            samples=2,
            pal_fn=lambda _k, i: "cream" if i in core.ring_front_set(12, 1) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Soft multi-lobed cream chest ruff (strictly L/R symmetric, below chin)
        ruff_c = V((0.0, -0.195, tz + 0.042))
        body.sphere(ruff_c, 0.112, 0.082, 0.095, "cream", segs=10, rings=5)
        for ox_r, oz_r, len_r, w_r in (
            (0.0, -0.02, 0.145, 0.064),
            (0.056, -0.01, 0.125, 0.050),
            (-0.056, -0.01, 0.125, 0.050),
        ):
            leaf_tube(
                body,
                [
                    ruff_c + V((ox_r * 0.7, -0.015, oz_r)),
                    ruff_c + V((ox_r, -0.032, oz_r - len_r * 0.52)),
                    ruff_c + V((ox_r * 0.65, -0.018, oz_r - len_r)),
                ],
                [w_r, w_r * 0.85, 0.012],
                [0.034, 0.028, 0.009],
                "cream",
                "cream",
                segs=8,
                samples=2,
            )

    # --- 4 slender dainty fox limbs seated cleanly in torso sockets with dark chocolate-brown paws ---
    leg_r = 0.040
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.082 * side, -0.155, tz - 0.015), 0.058, 0.060, 0.058, "main", segs=9, rings=5)
        body.tag = tag
        sh = V((0.094 * side, -0.155, tz - 0.015))
        el = V((0.100 * side, -0.140, tz * 0.54))
        ank = V((0.096 * side, -0.165, 0.030))
        body.sphere(sh, 0.048, 0.050, 0.048, "main", segs=8, rings=5)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, ank],
                [(leg_r * 1.12, leg_r * 1.08), (leg_r * 0.84, leg_r * 0.82), (leg_r * 0.70, leg_r * 0.68)],
                segs=9,
                samples=2,
                pal_fn=lambda k, _i: "paw" if k >= 3 else "main",
                cap_start="main",
                cap_end="paw",
            )
        arched_paw(body, 0.096 * side, -0.180, 0.0, 0.064, 0.088, 0.032, "paw", pal_claw="cream", claw_count=3, claw_len=0.022, claw_r=0.008)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.086 * side, 0.195, tz - 0.010), 0.064, 0.068, 0.064, "main", segs=9, rings=5)
        body.tag = tag
        hp = V((0.098 * side, 0.195, tz - 0.010))
        kn = V((0.106 * side, 0.165, tz * 0.60))
        hk = V((0.100 * side, 0.230, tz * 0.30))
        ank = V((0.098 * side, 0.195, 0.030))
        body.sphere(hp, 0.054, 0.056, 0.054, "main", segs=8, rings=5)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, ank],
                [(leg_r * 1.24, leg_r * 1.20), (leg_r * 0.92, leg_r * 0.88), (leg_r * 0.74, leg_r * 0.72), (leg_r * 0.68, leg_r * 0.66)],
                segs=9,
                samples=2,
                pal_fn=lambda k, _i: "paw" if k >= 5 else "main",
                cap_start="main",
                cap_end="paw",
            )
        arched_paw(body, 0.098 * side, 0.178, 0.0, 0.064, 0.088, 0.032, "paw", pal_claw="cream", claw_count=3, claw_len=0.022, claw_r=0.008)

    # --- 6 lush, plump, curled spiraling chestnut-orange fox tails fanning behind haunches ---
    body.tag = "tail"
    rump = V((0.0, 0.265, tz + 0.02))
    with mat_slot(body, "matte"):
        body.sphere(rump, 0.072, 0.072, 0.068, "main", segs=9, rings=5)
        # (az_deg, reach_x, reach_y, lift_z, r_coil, peak_r, z_off)
        fan_specs = (
            (-64.0, 0.36, 0.18, 0.19, 0.064, 0.074, 0.00),
            (-36.0, 0.40, 0.28, 0.30, 0.070, 0.078, 0.02),
            (-13.0, 0.38, 0.36, 0.39, 0.074, 0.080, 0.04),
            (13.0,  0.38, 0.36, 0.39, 0.074, 0.080, 0.04),
            (36.0,  0.40, 0.28, 0.30, 0.070, 0.078, 0.02),
            (64.0,  0.36, 0.18, 0.19, 0.064, 0.074, 0.00),
        )
        for az_deg, reach, back, lift, r_coil, r_pk, z_off in fan_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            rad_dir = V((sx, sy, 0.0)).normalized()
            lat_dir = V((sy, -sx, 0.0)).normalized()
            p0 = rump + V((sx * 0.025, 0.0, z_off * 0.3))
            p1 = rump + V((sx * reach * 0.45, sy * back * 0.50, lift * 0.24 + z_off))
            p2 = rump + V((sx * reach * 0.86, sy * back * 0.88, lift * 0.68 + z_off))
            # Spiral tip coil at the crown of each plump tail plume
            coil_c = p2 + V((sx * 0.02, sy * 0.01, r_coil * 1.15))
            # Tilt spiral plane laterally (~26 deg) so spiral curls read clearly in front, 3/4 & side views
            u_spiral = (rad_dir * 0.90 + lat_dir * (0.44 * (-1.0 if az_deg < 0 else 1.0))).normalized()
            v_spiral = V((0.0, 0.0, 1.0))
            pts = [p0, p1, p2]
            rads = [(0.032, 0.032), (0.056, 0.054), (r_pk, r_pk * 0.94)]
            n_sp = 10
            for k in range(1, n_sp + 1):
                t = k / n_sp
                ang = -math.pi * 0.42 + t * (1.85 * math.pi)
                rc = r_coil * ((0.18 / 1.0) ** (t ** 1.15))
                pts.append(coil_c + u_spiral * (math.cos(ang) * rc) + v_spiral * (math.sin(ang) * rc))
                rr = r_pk * (1.0 - 0.78 * (t ** 1.1))
                rads.append((rr, rr * 0.94))
            catmull_tube(
                body,
                pts,
                rads,
                segs=9,
                samples=2,
                pal_fn=lambda idx, _i: "tail_hi" if idx >= 20 else ("tail_o" if idx >= 2 else "main"),
                cap_start="main",
                cap_end="tail_hi",
                up_hint=u_spiral.cross(v_spiral),
            )
            body.sphere(pts[-1], 0.020, 0.020, 0.020, "tail_hi", segs=6, rings=4)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, tz)),
        ("Body", "Root", (0.0, 0.02, tz), (0.0, -0.18, tz + 0.045)),
        ("Head", "Body", (0.0, -0.18, tz + 0.045), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.265, tz + 0.02), (0.0, 0.56, tz + 0.24)),
        ("Arm.L", "Root", (0.094, -0.155, tz - 0.015), (0.096, -0.165, 0.02)),
        ("Arm.R", "Root", (-0.094, -0.155, tz - 0.015), (-0.096, -0.165, 0.02)),
        ("Leg.L", "Root", (0.098, 0.195, tz - 0.010), (0.098, 0.195, 0.02)),
        ("Leg.R", "Root", (-0.098, 0.195, tz - 0.010), (-0.098, 0.195, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def _tri_oriented(part: core.Part, va: int, vb: int, vc: int, pa: Vector, pb: Vector, pc: Vector, outward: Vector, pal: str):
    if (pb - pa).cross(pc - pa).dot(outward) < 0.0:
        part.face((va, vc, vb), pal)
    else:
        part.face((va, vb, vc), pal)


def _quad_oriented(part: core.Part, v0: int, v1: int, v2: int, v3: int, p0: Vector, p1: Vector, p2: Vector, outward: Vector, pal: str):
    if (p1 - p0).cross(p2 - p0).dot(outward) < 0.0:
        part.face((v0, v3, v2, v1), pal)
    else:
        part.face((v0, v1, v2, v3), pal)


def _scalloped_arc(p_start: Vector, p_end: Vector, apex: Vector, arch_lift: float, camber: float, steps: int = 4) -> list[Vector]:
    """Generate a concave upward-scalloped arc between p_start and p_end curving toward apex."""
    chord_mid = (p_start + p_end) * 0.5
    up_dir = (apex - chord_mid)
    if up_dir.length > 1e-5:
        up_dir.normalize()
    else:
        up_dir = Vector((0.0, 0.0, 1.0))
    pts = []
    for k in range(steps + 1):
        t = k / steps
        arch = 4.0 * t * (1.0 - t)
        p = p_start.lerp(p_end, t) + up_dir * (arch_lift * arch) + Vector((0.0, -camber * arch, 0.0))
        pts.append(p)
    return pts


def _wing_fan_manifold(part: core.Part, apex: Vector, arc_pts: list[Vector], thick: float, pal_mem: str):
    """Build a closed manifold scalloped wing-bay fan from apex to arc_pts."""
    n = len(arc_pts)
    if n < 2:
        return
    # Compute consistent front (-Y) normal for the fan
    avg_n = Vector((0.0, 0.0, 0.0))
    for i in range(n - 1):
        fn = (arc_pts[i] - apex).cross(arc_pts[i + 1] - apex)
        if fn.y > 0:
            fn = -fn
        avg_n += fn
    if avg_n.length < 1e-6:
        avg_n = Vector((0.0, -1.0, 0.0))
    else:
        avg_n.normalize()
    if avg_n.y > 0:
        avg_n = -avg_n

    off = avg_n * (thick * 0.5)
    ap_f_p = apex + off
    ap_b_p = apex - off
    ap_f = part.vert(ap_f_p)
    ap_b = part.vert(ap_b_p)
    arc_f_p = [p + off for p in arc_pts]
    arc_b_p = [p - off for p in arc_pts]
    arc_f = [part.vert(p) for p in arc_f_p]
    arc_b = [part.vert(p) for p in arc_b_p]

    for i in range(n - 1):
        _tri_oriented(part, ap_f, arc_f[i], arc_f[i + 1], ap_f_p, arc_f_p[i], arc_f_p[i + 1], avg_n, pal_mem)
        _tri_oriented(part, ap_b, arc_b[i + 1], arc_b[i], ap_b_p, arc_b_p[i + 1], arc_b_p[i], -avg_n, pal_mem)
        edge_mid = (arc_pts[i] + arc_pts[i + 1]) * 0.5
        out_rim = (edge_mid - apex).normalized()
        _quad_oriented(part, arc_f[i], arc_b[i], arc_b[i + 1], arc_f[i + 1], arc_f_p[i], arc_b_p[i], arc_b_p[i + 1], out_rim, pal_mem)

    # Close the two side edges (inside the finger spars) so the bay is 100% manifold
    s0_out = (arc_pts[0] - arc_pts[1]).normalized()
    _quad_oriented(part, ap_f, ap_b, arc_b[0], arc_f[0], ap_f_p, ap_b_p, arc_b_p[0], s0_out, pal_mem)
    s1_out = (arc_pts[-1] - arc_pts[-2]).normalized()
    _quad_oriented(part, ap_f, arc_f[-1], arc_b[-1], ap_b, ap_f_p, arc_f_p[-1], arc_b_p[-1], s1_out, pal_mem)


def _scalloped_bat_wing(
    part: core.Part,
    side: int,
    tag: str,
    sh: tuple[float, float, float],
    el: tuple[float, float, float],
    wr: tuple[float, float, float],
    tp: tuple[float, float, float],
    f1: tuple[float, float, float],
    f2: tuple[float, float, float],
    b_in: tuple[float, float, float],
    pal_strut: str,
    pal_mem: str,
    arch_lift: float = 0.055,
    thick: float = 0.014,
):
    """Build a swept arched bat wing with scalloped curved membrane bays and symmetric finger spars."""
    part.tag = tag
    v_sh = Vector((sh[0] * side, sh[1], sh[2]))
    v_el = Vector((el[0] * side, el[1], el[2]))
    v_wr = Vector((wr[0] * side, wr[1], wr[2]))
    v_tp = Vector((tp[0] * side, tp[1], tp[2]))
    v_f1 = Vector((f1[0] * side, f1[1], f1[2]))
    v_f2 = Vector((f2[0] * side, f2[1], f2[2]))
    v_bi = Vector((b_in[0] * side, b_in[1], b_in[2]))

    with mat_slot(part, "matte"):
        # Leading-edge arm & outer wing spar
        part.sphere(v_sh, 0.038, 0.038, 0.036, pal_strut, segs=7, rings=5)
        part.limb(
            [(v_sh, 0.030, 0.030), (v_el, 0.025, 0.025), (v_wr, 0.022, 0.022), (v_tp, 0.010, 0.010)],
            pal_strut,
            segs=6,
            cap_start=pal_strut,
            cap_end=pal_strut,
            smooth_path=False,
        )
        # Finger spars radiating from wrist apex
        for f_tip in (v_f1, v_f2):
            part.limb([(v_wr, 0.017, 0.017), (f_tip, 0.009, 0.009)], pal_strut, segs=6, cap_start=pal_strut, cap_end=pal_strut)

        # Scalloped curved membrane bays (manifold wedges)
        arc1 = _scalloped_arc(v_tp, v_f1, v_wr, arch_lift * 1.15, 0.010, steps=4)
        _wing_fan_manifold(part, v_wr, arc1, thick, pal_mem)

        arc2 = _scalloped_arc(v_f1, v_f2, v_wr, arch_lift, 0.012, steps=4)
        _wing_fan_manifold(part, v_wr, arc2, thick, pal_mem)

        _wing_fan_manifold(part, v_el, [v_wr, v_f2], thick, pal_mem)

        arc3 = _scalloped_arc(v_f2, v_bi, v_el, arch_lift * 0.85, 0.010, steps=4)
        _wing_fan_manifold(part, v_el, arc3, thick, pal_mem)

        _wing_fan_manifold(part, v_sh, [v_el, v_bi], thick, pal_mem)


def _bat_ear(
    part: core.Part,
    side: int,
    base: tuple[float, float, float],
    mid: tuple[float, float, float],
    tip: tuple[float, float, float],
    w_base: float,
    w_mid: float,
    th_base: float,
    pal_out: str,
    pal_in: str,
):
    """Build a cupped pointed bat ear with strictly symmetric front inner hollow."""
    pts = core.catmull(
        [
            Vector((base[0] * side, base[1], base[2])),
            Vector((mid[0] * side, mid[1], mid[2])),
            Vector((tip[0] * side, tip[1], tip[2])),
        ],
        samples=2,
    )
    ws = [w_base, (w_base + w_mid) * 0.55, w_mid, w_mid * 0.52, 0.008]
    ths = [th_base, th_base * 0.90, th_base * 0.72, th_base * 0.45, 0.007]
    segs = 8
    front_set = core.ring_front_set(segs, 1)
    rings = []
    for k, c in enumerate(pts):
        tan = pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]
        tan.normalize()
        # Use world -Y as front reference so front_set (centered at i=0) always faces -Y
        u = tan.cross(Vector((0.0, -1.0, 0.0)))
        if u.length < 1e-4:
            u = Vector((1.0, 0.0, 0.0))
        u.normalize()
        v = u.cross(tan).normalized()
        if v.y > 0:
            v = -v
            u = -u
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            # Slightly cup the front face (-Y, i.e., ca > 0 along v)
            cup = -0.28 * ths[k] * ca if ca > 0 else 0.0
            ring.append(c + u * (ws[k] * sa) + v * (ths[k] * ca + cup))
        rings.append(ring)

    def _ear_pal(k, i):
        return pal_in if (k >= 1 and i in front_set) else pal_out

    part.loft(rings, _ear_pal, closed=True, cap_start=pal_out, cap_end=pal_out)


def build_zubat(spec: dict):
    # Sleek high-detail faceted Gen-1 Zubat: compact oval cobalt bat torso, lavender-lined cupped ears,
    # subtle tiny fangs cleanly below Joe's chin, curved 3D cambered arched bat wings, and sweeping curved tail-streamers.
    head_c = (0.0, -0.045, 0.53)
    head_r = (0.168, 0.154, 0.168)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bat_mid": "#4c72d0",
            "bat_hi": "#6e94ee",
            "bat_dk": "#3252a6",
            "ear_in": "#9e4ea8",
            "wing_mem": "#8b3f9c",
            "wing_dk": "#5a226c",
            "fang": "#f4f6ff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="bat_mid",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    body.tag = "body"
    zub_sec = core.Sec(
        [
            (0.245, 0.025, 0.095, 0.090, 0.092),
            (0.305, 0.018, 0.142, 0.134, 0.134),
            (0.385, 0.006, 0.166, 0.154, 0.152),
            (0.465, -0.012, 0.164, 0.154, 0.150),
            (0.545, -0.028, 0.146, 0.138, 0.136),
            (0.610, -0.032, 0.105, 0.100, 0.100),
        ],
        pf=0.96,
        pb=1.02,
    )
    with mat_slot(body, "matte"):
        body.loft(
            [zub_sec.ring(z, 14) for z in zub_sec.z],
            lambda k, _i: "bat_dk" if k == 0 else "bat_mid",
            cap_start="bat_dk",
            cap_end="bat_mid",
        )
        # Cupped pointed bat ears deeply seated in skull with crisp lavender-orchid inner triangles
        body.tag = "head"
        z_ear_segs = 16
        z_ear_front = core.ring_front_set(z_ear_segs, 2)
        z_ear_pts = [
            ((0.082, -0.020, 0.625), 0.084, 0.048, 0.0),
            ((0.128, -0.018, 0.715), 0.092, 0.046, 0.28),
            ((0.182, -0.008, 0.815), 0.086, 0.040, 0.32),
            ((0.232, 0.012, 0.905), 0.052, 0.026, 0.24),
            ((0.262, 0.028, 0.955), 0.014, 0.010, 0.0),
        ]
        for side in (1, -1):
            rings = []
            for k, (pt, w, th, cup_k) in enumerate(z_ear_pts):
                p_cur = V((pt[0] * side, pt[1], pt[2]))
                p_prev_pt = z_ear_pts[max(0, k - 1)][0]
                p_next_pt = z_ear_pts[min(len(z_ear_pts) - 1, k + 1)][0]
                p_prev = V((p_prev_pt[0] * side, p_prev_pt[1], p_prev_pt[2]))
                p_next = V((p_next_pt[0] * side, p_next_pt[1], p_next_pt[2]))
                tan = (p_next - p_prev).normalized()
                u = tan.cross(V((0.0, -1.0, 0.0)))
                if u.length < 1e-4:
                    u = V((1.0, 0.0, 0.0))
                u.normalize()
                v = u.cross(tan).normalized()
                if v.y > 0:
                    v = -v
                    u = -u
                ring = []
                for i in range(z_ear_segs):
                    a = 2.0 * math.pi * i / z_ear_segs
                    ca, sa = math.cos(a), math.sin(a)
                    cup = -cup_k * th * ca if ca > 0 else 0.0
                    ring.append(p_cur + u * (w * sa) + v * (th * ca + cup))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, i, fs=z_ear_front: "ear_in" if (k in (1, 2) and i in fs) else "bat_mid",
                closed=True,
                cap_start="bat_mid",
                cap_end="bat_mid",
            )
    # Subtle tiny ivory fangs cleanly below Joe's chin (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.052 * side, -0.142, 0.422), (0.048 * side, -0.168, 0.372), 0.017, "fang", segs=5, r_tip=0.003)

    # Wide gracefully curved 3D cambered arched bat wings (curved leading arm sealed cleanly to membrane)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.130 * side, 0.018, 0.47), 0.058, 0.054, 0.056, "bat_dk", segs=9, rings=5)
        body.tag = tag
        v_sh = V((0.125 * side, 0.020, 0.47))
        v_el = V((0.295 * side, -0.032, 0.60))
        v_wr = V((0.485 * side, 0.018, 0.82))
        v_mt = V((0.680 * side, 0.072, 0.905))
        v_tp = V((0.865 * side, 0.045, 0.86))
        v_f1m = V((0.605 * side, 0.095, 0.61))
        v_f1 = V((0.700 * side, 0.065, 0.42))
        v_f2m = V((0.495 * side, 0.085, 0.56))
        v_f2 = V((0.480 * side, 0.048, 0.33))
        v_bi = V((0.130 * side, 0.025, 0.32))
        with mat_slot(body, "matte"):
            lead_pts = core.catmull([v_sh, v_el, v_wr, v_mt, v_tp], samples=3)
            catmull_tube(
                body,
                [v_sh, v_el, v_wr, v_mt, v_tp],
                [(0.032, 0.030), (0.028, 0.026), (0.024, 0.022), (0.017, 0.016), (0.010, 0.010)],
                segs=7,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_hi",
            )
            for f_pts in ([v_wr, v_f1m, v_f1], [v_wr, v_f2m, v_f2], [v_el, V((0.26 * side, 0.02, 0.44)), v_bi]):
                catmull_tube(
                    body,
                    f_pts,
                    [(0.018, 0.018), (0.014, 0.014), (0.009, 0.009)],
                    segs=6,
                    samples=2,
                    pal_fn="bat_dk",
                    cap_start="bat_mid",
                    cap_end="wing_dk",
                )
            body.sphere(v_el, 0.036, 0.034, 0.034, "bat_hi", segs=8, rings=5)
            body.sphere(v_wr, 0.035, 0.033, 0.033, "bat_hi", segs=8, rings=5)
            body.cone(v_wr + V((0.0, -0.01, 0.01)), v_wr + V((0.03 * side, -0.03, 0.09)), 0.018, "bat_hi", segs=6)
            # Seal curved outer leading edge (v_wr -> v_mt -> v_tp) to v_f1 with zero sky-gap
            _wing_fan_manifold(body, v_f1, lead_pts[6:], 0.015, "wing_mem")
            arc1 = _scalloped_arc(v_tp, v_f1, v_mt, 0.068, 0.024, steps=5)
            _wing_fan_manifold(body, v_mt, arc1, 0.015, "wing_mem")
            arc2 = _scalloped_arc(v_f1, v_f2, v_wr, 0.058, 0.020, steps=5)
            _wing_fan_manifold(body, v_wr, arc2, 0.015, "wing_mem")
            _wing_fan_manifold(body, v_el, [v_wr, v_f2m, v_f2], 0.015, "wing_mem")
            arc3 = _scalloped_arc(v_f2, v_bi, v_el, 0.050, 0.016, steps=5)
            _wing_fan_manifold(body, v_el, arc3, 0.015, "wing_mem")
            _wing_fan_manifold(body, v_sh, [v_el, v_bi], 0.015, "wing_mem")

    # Twin long graceful curved cobalt tail-streamers sweeping smoothly behind without tip kink
    body.tag = "tail"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.048 * side, 0.035, 0.28)),
                    V((0.072 * side, 0.115, 0.18)),
                    V((0.105 * side, 0.205, 0.095)),
                    V((0.142 * side, 0.290, 0.072)),
                    V((0.175 * side, 0.365, 0.115)),
                ],
                [(0.032, 0.026), (0.024, 0.020), (0.016, 0.014), (0.009, 0.008), (0.005, 0.005)],
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "bat_dk" if k >= 7 else "bat_mid",
                cap_start="bat_mid",
                cap_end="bat_dk",
            )

    bones = mk_bones(
        hip_z=0.32,
        top_z=0.52,
        head=(0.0, -0.04, 0.82),
        arm_l=((0.125, 0.020, 0.47), (0.865, 0.045, 0.86)),
        leg_x=0.08,
        tail=((0.0, 0.035, 0.28), (0.0, 0.345, 0.075)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.20)


def build_golbat(spec: dict):
    # Chunky faceted Gen-1 Golbat (16-seg torso) with flush Joe face on upper forehead/brow,
    # clean recessed dark-plum open mouth & sculpted jaw rim with 4 sharp ivory fangs + pink tongue
    # cleanly below Joe's chin, huge dramatic 3D arched serrated wings, and clawed dark-blue bat feet.
    flush_c = (0.0, -0.020, 0.620)
    flush_r = (0.196, 0.178, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#260e32", "maw_rim": "#3a5a96", "tongue": "#de5a8a", "fang": "#f8f6ec", "ear_in": "#964aa4", "wing_dk": "#5a226c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=(flush_r[0] + 0.004, flush_r[1] + 0.004, flush_r[2] + 0.004),
        flush_scale=(0.74, 0.65),
        flush_tag="body",
        flush_protrude=0.018,
    )
    body.tag = "body"
    gol_sec = core.Sec(
        [
            (0.110, 0.035, 0.168, 0.155, 0.145),
            (0.165, 0.020, 0.242, 0.220, 0.200),
            (0.230, 0.012, 0.278, 0.238, 0.222),
            (0.310, 0.008, 0.288, 0.244, 0.228),
            (0.390, 0.004, 0.276, 0.230, 0.222),
            (0.455, -0.005, 0.244, 0.194, 0.205),
            (0.535, -0.016, 0.214, 0.166, 0.182),
            (0.620, -0.020, 0.194, 0.172, 0.166),
            (0.692, -0.018, 0.162, 0.144, 0.144),
            (0.754, -0.012, 0.105, 0.096, 0.096),
        ],
        pf=0.96,
        pb=1.02,
    )
    # Build torso rings with a clean 3D recessed mouth pocket on z in [0.23, 0.31, 0.39] (strict L/R symmetry)
    gol_rings = []
    for k, z in enumerate(gol_sec.z):
        ring = gol_sec.ring(z, 16)
        if k in (2, 3, 4):
            for idx in (15, 0, 1):
                ring[idx].y = -0.045
            for idx in (14, 2):
                ring[idx].y = -0.105
        gol_rings.append(ring)

    maw_core = core.ring_front_set(16, 2)  # {14, 15, 0, 1}
    maw_bevel = {13, 2}

    def gpal(k, i):
        if k in (2, 3) and i in maw_core:
            return "maw"
        if k in (1, 4) and i in maw_core:
            return "maw_rim"
        if k in (2, 3) and i in maw_bevel:
            return "maw_rim"
        return "main"

    with mat_slot(body, "matte"):
        body.loft(gol_rings, gpal, cap_start="dark", cap_end="main")
        # Sculpted cobalt U-shaped lower jaw & upper lip frame cleanly below Joe's chin (zero face clipping)
        lower_jaw_pts = [
            V((-0.190, -0.145, 0.425)),
            V((-0.196, -0.175, 0.305)),
            V((-0.158, -0.195, 0.198)),
            V((0.0, -0.208, 0.165)),
            V((0.158, -0.195, 0.198)),
            V((0.196, -0.175, 0.305)),
            V((0.190, -0.145, 0.425)),
        ]
        catmull_tube(
            body,
            lower_jaw_pts,
            [(0.020, 0.020), (0.026, 0.024), (0.030, 0.028), (0.032, 0.030), (0.030, 0.028), (0.026, 0.024), (0.020, 0.020)],
            segs=7,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        upper_lip_pts = [
            V((-0.190, -0.145, 0.425)),
            V((-0.108, -0.188, 0.440)),
            V((0.0, -0.198, 0.444)),
            V((0.108, -0.188, 0.440)),
            V((0.190, -0.145, 0.425)),
        ]
        catmull_tube(
            body,
            upper_lip_pts,
            [(0.020, 0.020), (0.024, 0.022), (0.025, 0.023), (0.024, 0.022), (0.020, 0.020)],
            segs=7,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.140, 0.202), 0.115, 0.070, 0.028, "tongue", segs=10, rings=5)

    # 4 crisp sharp ivory fangs seated solidly inside upper & lower lip arches (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.122 * side, -0.180, 0.432), (0.112 * side, -0.205, 0.325), (0.032, 0.026), "fang", segs=6, r_tip=0.004)
            body.cone((0.114 * side, -0.182, 0.178), (0.105 * side, -0.202, 0.288), (0.030, 0.025), "fang", segs=6, r_tip=0.004)

    # Fierce pointed lavender-lined ears deeply seated in skull with clean cobalt tips
    body.tag = "body"
    g_ear_segs = 16
    g_ear_front = core.ring_front_set(g_ear_segs, 2)
    g_ear_pts = [
        ((0.102, 0.008, 0.675), 0.068, 0.042, 0.0),
        ((0.132, 0.010, 0.735), 0.062, 0.038, 0.28),
        ((0.165, 0.014, 0.798), 0.048, 0.030, 0.30),
        ((0.192, 0.020, 0.850), 0.026, 0.018, 0.18),
        ((0.206, 0.024, 0.878), 0.010, 0.009, 0.0),
    ]
    with mat_slot(body, "matte"):
        for side in (1, -1):
            rings = []
            for k, (pt, w, th, cup_k) in enumerate(g_ear_pts):
                p_cur = V((pt[0] * side, pt[1], pt[2]))
                p_prev_pt = g_ear_pts[max(0, k - 1)][0]
                p_next_pt = g_ear_pts[min(len(g_ear_pts) - 1, k + 1)][0]
                p_prev = V((p_prev_pt[0] * side, p_prev_pt[1], p_prev_pt[2]))
                p_next = V((p_next_pt[0] * side, p_next_pt[1], p_next_pt[2]))
                tan = (p_next - p_prev).normalized()
                u = tan.cross(V((0.0, -1.0, 0.0)))
                if u.length < 1e-4:
                    u = V((1.0, 0.0, 0.0))
                u.normalize()
                v = u.cross(tan).normalized()
                if v.y > 0:
                    v = -v
                    u = -u
                ring = []
                for i in range(g_ear_segs):
                    a = 2.0 * math.pi * i / g_ear_segs
                    ca, sa = math.cos(a), math.sin(a)
                    cup = -cup_k * th * ca if ca > 0 else 0.0
                    ring.append(p_cur + u * (w * sa) + v * (th * ca + cup))
                rings.append(ring)
            body.loft(
                rings,
                lambda k, i, fs=g_ear_front: "ear_in" if (k in (1, 2) and i in fs) else "main",
                closed=True,
                cap_start="main",
                cap_end="main",
            )

    # Huge dramatic 3D arched serrated bat wings with curved spars & sealed cambered deep plum-violet membranes
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.210 * side, 0.035, 0.465), 0.072, 0.068, 0.070, "main", segs=9, rings=5)
        body.tag = tag
        v_sh = V((0.205 * side, 0.035, 0.465))
        v_el = V((0.405 * side, -0.028, 0.605))
        v_wr = V((0.595 * side, 0.030, 0.865))
        v_mt = V((0.835 * side, 0.100, 0.985))
        v_tp = V((1.050 * side, 0.070, 0.955))
        v_f1m = V((0.735 * side, 0.115, 0.640))
        v_f1 = V((0.855 * side, 0.085, 0.435))
        v_f2m = V((0.595 * side, 0.100, 0.560))
        v_f2 = V((0.565 * side, 0.060, 0.315))
        v_bi = V((0.195 * side, 0.040, 0.285))
        with mat_slot(body, "matte"):
            lead_pts = core.catmull([v_sh, v_el, v_wr, v_mt, v_tp], samples=3)
            catmull_tube(
                body,
                [v_sh, v_el, v_wr, v_mt, v_tp],
                [(0.038, 0.036), (0.032, 0.030), (0.028, 0.026), (0.020, 0.019), (0.011, 0.011)],
                segs=7,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="hi",
            )
            for f_pts in ([v_wr, v_f1m, v_f1], [v_wr, v_f2m, v_f2], [v_el, V((0.35 * side, 0.03, 0.42)), v_bi]):
                catmull_tube(
                    body,
                    f_pts,
                    [(0.020, 0.020), (0.015, 0.015), (0.010, 0.010)],
                    segs=6,
                    samples=2,
                    pal_fn="dark",
                    cap_start="main",
                    cap_end="wing_dk",
                )
            body.sphere(v_el, 0.042, 0.040, 0.040, "hi", segs=8, rings=5)
            body.sphere(v_wr, 0.040, 0.038, 0.038, "hi", segs=8, rings=5)
            body.cone(v_wr + V((0.0, -0.012, 0.012)), v_wr + V((0.035 * side, -0.035, 0.105)), 0.021, "hi", segs=6)
            _wing_fan_manifold(body, v_f1, lead_pts[6:], 0.017, "wing")
            arc1 = _scalloped_arc(v_tp, v_f1, v_mt, 0.082, 0.028, steps=5)
            _wing_fan_manifold(body, v_mt, arc1, 0.017, "wing")
            arc2 = _scalloped_arc(v_f1, v_f2, v_wr, 0.070, 0.024, steps=5)
            _wing_fan_manifold(body, v_wr, arc2, 0.017, "wing")
            _wing_fan_manifold(body, v_el, [v_wr, v_f2m, v_f2], 0.017, "wing")
            arc3 = _scalloped_arc(v_f2, v_bi, v_el, 0.060, 0.018, steps=5)
            _wing_fan_manifold(body, v_el, arc3, 0.017, "wing")
            _wing_fan_manifold(body, v_sh, [v_el, v_bi], 0.017, "wing")

    # Sturdy seated clawed dark-blue bat legs & feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.02, 0.22), 0.072, 0.070, 0.070, "main", segs=8, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.128 * side, 0.02, 0.22), 0.064, 0.064, 0.064, "main", segs=8, rings=5)
            body.limb(
                [
                    ((0.128 * side, 0.02, 0.22), 0.056, 0.058),
                    ((0.132 * side, -0.01, 0.095), 0.044, 0.046),
                    ((0.132 * side, -0.03, 0.035), 0.042, 0.044),
                ],
                "dark",
                segs=8,
                cap_start="main",
                cap_end="dark",
                smooth_path=False,
            )
            pad_foot(body, side, tag, 0.132, -0.048, 0.068, 0.092, 0.036, "dark", None)
            for dx in (-0.030, 0.030):
                body.cone(
                    V((0.132 * side + dx, -0.115, 0.026)),
                    V((0.132 * side + dx * 1.25, -0.175, 0.010)),
                    0.018,
                    "fang",
                    segs=5,
                    r_tip=0.003,
                )

    bones = [
        (
            (nm, par, (0.128, 0.02, 0.22), (0.132, -0.03, 0.035))
            if nm == "Leg.L"
            else (nm, par, (-0.128, 0.02, 0.22), (-0.132, -0.03, 0.035))
            if nm == "Leg.R"
            else (nm, par, h, t)
        )
        for nm, par, h, t in mk_bones(
            hip_z=0.22,
            top_z=0.58,
            head=(0.0, -0.02, 0.86),
            arm_l=((0.205, 0.035, 0.465), (1.050, 0.080, 0.955)),
            leg_x=0.132,
            tail=((0.0, 0.20, 0.23), (0.0, 0.30, 0.19)),
        )
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.12)


def build_gloom(spec: dict):
    # Plump faceted deep-indigo body with cute stubby arms & rounded feet,
    # subtle glossy pale-cream nectar drool bead below Joe's chin,
    # topped by Gloom's iconic bulbous spotted crimson-brown Rafflesia bulb dome
    # surrounded by 4 thick, plump, organically curved terracotta-orange petals.
    flush_c = (0.0, -0.006, 0.344)
    flush_r = (0.282, 0.258, 0.226)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "spot": "#f2dfb0",
            "leaf_dk": "#8e3018",
            "petal_hi": "#e06c38",
            "bud": "#8c2c1a",
            "bud_dk": "#5a1a0e",
            "bud_hi": "#ad3c24",
            "drool": "#efe7ce",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.340), 0.292, 0.264, 0.236, "main", segs=18, rings=11)

    # Subtle glossy pale-cream nectar drool bead tucked cleanly below Joe's chin (zero face clip)
    with mat_slot(body, "gloss"):
        drool_pts = [
            V((0.030, -0.220, 0.204)),
            V((0.034, -0.232, 0.186)),
            V((0.035, -0.228, 0.166)),
        ]
        catmull_tube(
            body,
            drool_pts,
            [(0.008, 0.007), (0.010, 0.008), (0.014, 0.011)],
            segs=8,
            samples=2,
            pal_fn="drool",
            cap_start="drool",
            cap_end="drool",
        )
        body.sphere((0.035, -0.228, 0.162), 0.016, 0.014, 0.019, "drool", segs=8, rings=5)

    # Iconic Rafflesia flower crown:
    # 1) Unified bulbous 4-lobed deep crimson-brown central bulb dome with flush cream spots
    # 2) 4 thick, plump, organically curved terracotta-orange petals arching gracefully outward
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Calyx collar deeply seated into the top of the indigo body
        body.sphere((0.0, 0.0, 0.525), 0.195, 0.195, 0.088, "bud_dk", segs=14, rings=6)

        # 4-lobed bulbous crimson-brown Rafflesia central bulb dome with flush cream spots
        body.sphere((0.0, 0.0, 0.618), 0.168, 0.168, 0.132, "bud_hi", segs=12, rings=7)
        for k in range(4):
            ang = math.radians(45.0 + 90.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            lobe_c = V((ca * 0.112, sa * 0.112, 0.598))
            body.sphere(lobe_c, 0.162, 0.162, 0.132, "bud", segs=12, rings=7)
            # Symmetric flush pale-cream spots embedded cleanly onto upper/outer dome of each lobe
            for az_off, el, sr in ((-0.34, 0.45, 0.036), (0.34, 0.45, 0.036), (0.0, 0.96, 0.038)):
                az = ang + az_off
                n_dir = V((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))).normalized()
                sp_pos = lobe_c + V((n_dir.x * 0.150, n_dir.y * 0.150, n_dir.z * 0.122))
                body.sphere(sp_pos, sr, sr, sr * 0.44, "spot", segs=8, rings=4)
        body.sphere((0.0, 0.0, 0.728), 0.062, 0.062, 0.028, "bud_dk", segs=10, rings=5)

        # 4 thick, plump, organically curved terracotta-orange petals arching gracefully outward around crown
        petal_angles = (38.0, 142.0, 218.0, 322.0)
        for ang_deg in petal_angles:
            ang_l = math.radians(ang_deg)
            cx_l, sy_l = math.cos(ang_l), math.sin(ang_l)
            path = [
                V((cx_l * 0.10, sy_l * 0.10, 0.535)),
                V((cx_l * 0.23, sy_l * 0.23, 0.572)),
                V((cx_l * 0.36, sy_l * 0.36, 0.558)),
                V((cx_l * 0.47, sy_l * 0.47, 0.498)),
                V((cx_l * 0.53, sy_l * 0.53, 0.425)),
            ]
            leaf_tube(
                body,
                path,
                [0.112, 0.195, 0.222, 0.172, 0.074],
                [0.046, 0.054, 0.046, 0.032, 0.016],
                "leaf_dk",
                "petal_hi",
                trough=-0.018,
                hint=(0.0, 0.0, 1.0),
                segs=12,
                samples=3,
            )

    # Cute stubby indigo arms & sturdy rounded feet seated cleanly into sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.252 * side, -0.02, 0.320), 0.070, 0.066, 0.066, "main", segs=10, rings=5)
        stub_arm(body, side, tag, (0.252, -0.02, 0.320), (0.335, -0.058, 0.278), (0.390, -0.095, 0.235), 0.066, 0.052, "main", "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.145 * side, 0.0, 0.192), 0.086, 0.086, 0.082, "main", segs=10, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.145 * side, 0.0, 0.212), 0.072, 0.072),
                    ((0.145 * side, -0.028, 0.032), 0.062, 0.062),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.145, -0.055, 0.088, 0.128, 0.054, "main", None)

    bones = mk_bones(
        hip_z=0.19,
        top_z=0.46,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.252, -0.02, 0.320), (0.390, -0.095, 0.235)),
        leg_x=0.145,
        tail=((0.0, 0.22, 0.21), (0.0, 0.30, 0.19)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_oddish(spec: dict):
    # Plump jewel-faceted deep-indigo radish-bulb body with sturdy cute stubby rounded feet
    # seated smoothly underneath, topped directly by a lush crown of 5 thick, curved,
    # ribbed vivid-emerald leaves sprouting straight out of the top of the head in an open fan.
    flush_c = (0.0, -0.002, 0.312)
    flush_r = (0.256, 0.242, 0.248)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leaf_dk": "#24702e", "leaf_rib": "#52cf5c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.76),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.006, 0.310), 0.264, 0.248, 0.250, "main", segs=18, rings=11)

    # Lush crown of 5 thick, curved, ribbed vivid-emerald leaves sprouting directly from top of head (NO stick!)
    body.tag = "head"
    crown = V((0.0, 0.005, 0.502))
    with mat_slot(body, "matte"):
        # Wide embedded rosette base seated deep inside the top of the radish bulb
        body.sphere((0.0, 0.005, 0.495), 0.142, 0.142, 0.056, "leaf_dk", segs=12, rings=6)

        # 5 thick leaves fanning diagonally upward & outward right out of the head crown:
        # (angle_deg, base_r, reach_r, h_peak, h_tip, w_scale)
        leaf_specs = [
            (90.0,  0.045, 0.26, 0.40, 0.38, 1.08),   # tall center-back plume rising boldly
            (22.0,  0.068, 0.42, 0.34, 0.30, 1.02),   # wide right blade arching outward-up
            (158.0, 0.068, 0.42, 0.34, 0.30, 1.02),   # wide left blade arching outward-up
            (-26.0, 0.065, 0.36, 0.33, 0.27, 0.96),   # front-right fanning blade
            (206.0, 0.065, 0.36, 0.33, 0.27, 0.96),   # front-left fanning blade
        ]
        for ang_deg, r_base, r_out, h_peak, h_tip, w_scale in leaf_specs:
            ang = math.radians(ang_deg)
            ca, sa = math.cos(ang), math.sin(ang)
            # Sprout outward immediately from wide base inside bulb (no narrow vertical stalk!)
            p0 = crown + V((ca * r_base, sa * r_base, -0.050))
            p1 = crown + V((ca * (r_base + r_out * 0.26), sa * (r_base + r_out * 0.26), h_peak * 0.36))
            p2 = crown + V((ca * (r_base + r_out * 0.56), sa * (r_base + r_out * 0.56), h_peak * 0.80))
            p3 = crown + V((ca * (r_base + r_out * 0.85), sa * (r_base + r_out * 0.85), h_peak))
            p4 = crown + V((ca * (r_base + r_out * 1.10), sa * (r_base + r_out * 1.10), h_tip))
            leaf_tube(
                body,
                [p0, p1, p2, p3, p4],
                [w * w_scale for w in (0.088, 0.148, 0.184, 0.132, 0.022)],
                [0.042, 0.042, 0.034, 0.022, 0.008],
                "leaf_dk",
                "leaf",
                trough=0.022,
                hint=(-ca, -sa, 0.82),
                segs=12,
                samples=3,
            )
            # Bold sculpted central midrib following exact leaf spline (catmull_tube)
            rib_n = V((-ca * 0.35, -sa * 0.35, 0.92)).normalized()
            catmull_tube(
                body,
                [p0 + rib_n * 0.008, p1 + rib_n * 0.012, p2 + rib_n * 0.012, p3 + rib_n * 0.008],
                [(0.024, 0.020), (0.022, 0.018), (0.017, 0.014), (0.009, 0.007)],
                segs=6,
                samples=3,
                pal_fn="leaf_rib",
                cap_start="leaf_dk",
                cap_end="leaf_rib",
            )

    # Sturdy cute stubby rounded indigo feet seated smoothly underneath at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.015, 0.118), 0.082, 0.082, 0.074, "main", segs=10, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.118 * side, -0.015, 0.140), 0.072, 0.072),
                    ((0.118 * side, -0.032, 0.052), 0.066, 0.066),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.118, -0.048, 0.090, 0.128, 0.064, "main", None)

    bones = mk_bones(
        hip_z=0.14,
        top_z=0.42,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.22, 0.0, 0.28), (0.28, 0.0, 0.28)),
        leg_x=0.118,
        tail=((0.0, 0.20, 0.18), (0.0, 0.26, 0.16)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_vileplume(spec: dict):
    # Plump deep-navy-blue faceted bulb body with lively reaching arms & planted stubby feet,
    # crowned by a billowing, thick, pillowy 5-petal giant crimson Rafflesia bloom with raised
    # beveled cream-white oval spots and a deep sculptural cinnamon-brown calyx cup.
    flush_c = (0.0, -0.020, 0.275)
    flush_r = (0.268, 0.246, 0.208)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "petal": "#da3342",
            "petal_dk": "#921824",
            "petal_hi": "#eb4b56",
            "spot": "#faf3e3",
            "spot_rim": "#e4d8be",
            "bulb": "#c96220",
            "bulb_dk": "#3d1706",
            "bulb_mid": "#9f4412",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.012,
    )

    tilt_rad = math.radians(-8.5)
    ct, st = math.cos(tilt_rad), math.sin(tilt_rad)
    pivot_z = 0.525

    def _tilt(p: Vector) -> Vector:
        dz = p.z - pivot_z
        return V((p.x, p.y * ct - dz * st, pivot_z + p.y * st + dz * ct))

    def _petal_pt(ang: float, u: float, a_ring: float) -> Vector:
        """Surface point on billowing Rafflesia petal at radial frac u in [0..1] and ring angle a_ring."""
        ca, sa = math.cos(ang), math.sin(ang)
        tx, ty = -sa, ca
        # Radial reach from central calyx out to broad rounded petal edge
        rad = 0.110 + 0.575 * u
        # Gentle billowing arch (cupped & plump, NOT drooping like an umbrella or pinching to a tube)
        z_arc = 0.528 + 0.068 * math.sin(math.pi * (u ** 0.78)) + 0.012 * u
        # Broad heart/paddle Rafflesia lobe tapering cleanly to a wide flat rounded edge
        w_prof = math.sin(math.pi * (0.14 + 0.82 * (u ** 0.62)))
        hw = (0.125 + 0.255 * w_prof) * max(0.18, math.sqrt(max(0.0, 1.0 - (u ** 3.6) * 0.94)))
        # Thick pillowy middle tapering to a thin rounded petal edge at u=1
        ht = (0.048 + 0.056 * math.sin(math.pi * (0.12 + 0.86 * (u ** 0.72)))) * max(0.14, 1.0 - (u ** 3.2) * 0.86)
        cw, sw = math.cos(a_ring), math.sin(a_ring)
        dz_local = ht * (sw * (1.08 if sw > 0 else 0.76))
        cup_lift = 0.022 * (cw * cw) * math.sin(math.pi * u)
        px = ca * rad + tx * (hw * cw)
        py = sa * rad + ty * (hw * cw)
        pz = z_arc + dz_local + cup_lift
        return _tilt(V((px, py, pz)))

    def _rafflesia_petal(ang: float):
        """Thick, billowing, closed-manifold faceted Rafflesia petal lobe with smooth rounded edge."""
        us = (0.0, 0.15, 0.32, 0.50, 0.68, 0.84, 0.94, 0.99)
        n_ring = 16
        rings = []
        for u in us:
            rings.append([_petal_pt(ang, u, 2.0 * math.pi * j / n_ring) for j in range(n_ring)])

        def _ppal(k: int, j: int) -> str:
            a = 2.0 * math.pi * (j + 0.5) / n_ring
            sa = math.sin(a)
            if sa > 0.16:
                return "petal_hi" if k in (2, 3, 4) and sa > 0.60 else "petal"
            return "petal_dk"

        vr = body.loft(rings, _ppal, closed=True, cap_start="petal_dk")
        tip_c = _petal_pt(ang, 1.0, 0.0)
        body.fan(vr[-1], tip_c, "petal")

    def _petal_spot(ang: float, u: float, lat_frac: float, r_rad: float, r_lat: float, rot_rad: float):
        """Flush-beveled cream-white oval spot seated smoothly into petal dome."""
        a_center = math.pi * 0.5 + lat_frac * 0.85
        p_surf = _petal_pt(ang, u, a_center)
        pu = (_petal_pt(ang, min(0.99, u + 0.02), a_center) - _petal_pt(ang, max(0.0, u - 0.02), a_center)).normalized()
        pv = (_petal_pt(ang, u, a_center + 0.06) - _petal_pt(ang, u, a_center - 0.06)).normalized()
        nrm = pu.cross(pv).normalized()
        if nrm.z < 0:
            nrm = -nrm
        tv = nrm.cross(pu).normalized()
        tu = tv.cross(nrm).normalized()
        cr, sr = math.cos(rot_rad), math.sin(rot_rad)
        du = tu * cr + tv * sr
        dv = -tu * sr + tv * cr

        n_s = 10
        base_ring, mid_ring, top_ring = [], [], []
        for i in range(n_s):
            th = 2.0 * math.pi * i / n_s
            ox = du * (r_rad * math.cos(th)) + dv * (r_lat * math.sin(th))
            base_ring.append(p_surf - nrm * 0.012 + ox * 1.04)
            mid_ring.append(p_surf + nrm * 0.005 + ox * 0.96)
            top_ring.append(p_surf + nrm * 0.010 + ox * 0.78)
        body.loft(
            [base_ring, mid_ring, top_ring],
            lambda k, _i: "spot_rim" if k == 0 else "spot",
            closed=True,
            cap_start="spot_rim",
            cap_end="spot",
        )

    # Sturdy deep-navy-blue faceted bulb body (24-seg smooth teardrop loft)
    body.tag = "body"
    with mat_slot(body, "matte"):
        body_rings = [
            core.ellipse_ring(0.0, 0.010, 0.088, 0.168, 0.160, 24),
            core.ellipse_ring(0.0, 0.010, 0.145, 0.242, 0.226, 24),
            core.ellipse_ring(0.0, 0.004, 0.215, 0.278, 0.254, 24),
            core.ellipse_ring(0.0, -0.002, 0.285, 0.276, 0.252, 24),
            core.ellipse_ring(0.0, -0.004, 0.355, 0.252, 0.232, 24),
            core.ellipse_ring(0.0, -0.002, 0.420, 0.214, 0.198, 24),
            core.ellipse_ring(0.0, 0.000, 0.478, 0.172, 0.164, 24),
            core.ellipse_ring(0.0, 0.000, 0.525, 0.140, 0.136, 24),
        ]
        body.loft(body_rings, "main", closed=True, cap_start="main", cap_end="main")

    # Iconic plump billowing 5-petal giant crimson Rafflesia bloom seated solidly on crown
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Smooth continuous crimson under-calyx collar sealing flower cleanly onto navy bulb (zero spider-rib gap!)
        collar_prof = (
            (0.472, 0.178, "petal_dk"),
            (0.502, 0.255, "petal_dk"),
            (0.538, 0.280, "petal"),
            (0.568, 0.240, "petal"),
        )
        collar_rings = [
            [_tilt(V((r * math.cos(2.0 * math.pi * i / 20), r * math.sin(2.0 * math.pi * i / 20), z))) for i in range(20)]
            for z, r, _p in collar_prof
        ]
        body.loft(collar_rings, lambda k, _i: collar_prof[k][2], closed=True, cap_start="petal_dk", cap_end="petal")

        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            _rafflesia_petal(ang)
            # Well-spaced bold raised beveled cream-white oval Rafflesia spots on each petal
            for u_s, lat_s, rr, rl, rot_d in (
                (0.36, -0.36, 0.064, 0.050, 18.0),
                (0.42, 0.38, 0.060, 0.046, -22.0),
                (0.62, -0.10, 0.078, 0.060, 8.0),
                (0.75, 0.44, 0.046, 0.036, -28.0),
            ):
                _petal_spot(ang, u_s, lat_s, rr, rl, math.radians(rot_d))

        # Prominent deep sculptural cinnamon-brown central calyx cup rising cleanly above petal center
        cup_prof = (
            (0.545, 0.205, "bulb_mid"),
            (0.605, 0.236, "bulb_mid"),
            (0.675, 0.246, "bulb"),
            (0.745, 0.228, "bulb"),
            (0.778, 0.194, "bulb"),
            (0.770, 0.158, "bulb_mid"),
            (0.725, 0.128, "bulb_dk"),
            (0.650, 0.104, "bulb_dk"),
            (0.585, 0.078, "bulb_dk"),
        )
        cup_rings = [
            [_tilt(V((r * math.cos(2.0 * math.pi * i / 22), r * math.sin(2.0 * math.pi * i / 22), z))) for i in range(22)]
            for z, r, _p in cup_prof
        ]
        body.loft(cup_rings, lambda k, _i: cup_prof[k][2], closed=True, cap_start="bulb_mid", cap_end="bulb_dk")
        # Sculpted central stamen boss & 5 radial cinnamon ridges inside the dark-mahogany pit
        body.sphere(_tilt(V((0.0, 0.0, 0.605))), 0.064, 0.064, 0.048, "bulb_mid", segs=10, rings=5)
        for k in range(5):
            ang = math.radians(k * 72.0 - 54.0)
            ca, sa = math.cos(ang), math.sin(ang)
            catmull_tube(
                body,
                [_tilt(V((ca * 0.035, sa * 0.035, 0.610))), _tilt(V((ca * 0.092, sa * 0.092, 0.640)))],
                [(0.022, 0.022), (0.014, 0.014)],
                segs=6,
                samples=1,
                pal_fn="bulb",
                cap_start="bulb",
                cap_end="bulb_mid",
            )

    # Lively reaching deep-navy-blue arms seated solidly in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.242 * side, -0.020, 0.275), 0.074, 0.070, 0.068, "main", segs=10, rings=5)
        body.tag = tag
        sh = V((0.238 * side, -0.020, 0.275))
        el = V((0.325 * side, -0.075, 0.295))
        hd = V((0.382 * side, -0.145, 0.328))
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.068, 0.066, 0.064, "main", segs=10, rings=5)
            catmull_tube(
                body,
                [sh, el, hd],
                [(0.066, 0.064), (0.056, 0.054), (0.052, 0.050)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(hd, 0.058, 0.056, 0.054, "main", segs=10, rings=5)

    # Planted stubby deep-navy-blue legs & broad rounded feet seated at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.140 * side, 0.005, 0.155), 0.092, 0.092, 0.084, "main", segs=10, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.140 * side, 0.005, 0.175), 0.074, 0.074),
                    ((0.142 * side, -0.025, 0.035), 0.062, 0.062),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
            arched_paw(body, 0.144 * side, -0.062, 0.0, 0.132, 0.185, 0.056, "main", pal_claw=None, claw_count=3, toe_pal="main")

    bones = mk_bones(
        hip_z=0.165,
        top_z=0.41,
        head=(0.0, 0.0, 0.68),
        arm_l=((0.238, -0.020, 0.275), (0.382, -0.145, 0.328)),
        leg_x=0.142,
        tail=((0.0, 0.20, 0.17), (0.0, 0.26, 0.15)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_ninetales(spec: dict):
    # Regal, ethereal, slender golden-cream Gen-1 Ninetales kitsune (worthy successor to v36 Vulpixjoe):
    # muscular quadruped body, graceful arched fox neck, plush flowing layered head crest & neck mane,
    # alert dark-lined fox ears, dainty poised legs & paws, and 9 magnificent sinuous sweeping
    # golden-cream tails tipped in fiery vermilion-orange.
    head_c = (0.0, -0.31, 0.74)
    head_r = (0.168, 0.158, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream": "#fbf3d4",
            "gold": "#e2c068",
            "flame": "#e0702c",
            "vermilion": "#ec5e24",
            "inner": "#6e3c18",
            "horn": "#f7efd8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _silky_plume(pts_ctrl, radii, pal_k="hi", pal_tip_k=None, tip_idx=99, segs=9):
        catmull_tube(
            body,
            pts_ctrl,
            radii,
            segs=segs,
            samples=2,
            pal_fn=lambda k, _i: pal_tip_k if (pal_tip_k and k >= tip_idx) else pal_k,
            cap_start=pal_k,
            cap_end=pal_tip_k or pal_k,
            up_hint=V((0.0, 0.0, 1.0)),
        )

    # --- 1. Head: dainty fox cheeks, alert dark-lined fox ears, flowing layered golden-cream head crest ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Subtle fox cheek tufts framing lower jaw cleanly
            body.sphere((0.092 * side, head_c[1] - 0.015, head_c[2] - 0.048), 0.056, 0.056, 0.044, "main", segs=9, rings=5)
            # Alert pointed fox ears with dark-brown inner hollows & gold tips, deeply seated in skull
            ear_path = [
                V((0.088 * side, head_c[1] + 0.020, head_c[2] + 0.086)),
                V((0.160 * side, head_c[1] + 0.030, head_c[2] + 0.200)),
                V((0.222 * side, head_c[1] + 0.044, head_c[2] + 0.305)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.074, 0.062, 0.015],
                [0.035, 0.026, 0.009],
                "main",
                "inner",
                trough=0.018,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.72,
                pal_tip="gold",
                segs=10,
                samples=3,
            )

        # Flowing layered golden-cream head crest (sweeping back in soft S-curved locks, zero spiky sticks)
        cr = V((0.0, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.76))
        body.sphere(cr + V((0.0, 0.042, -0.010)), 0.088, 0.096, 0.060, "hi", segs=10, rings=6)
        # Center grand sweeping plume
        _silky_plume(
            [cr + V((0.0, -0.01, 0.01)), cr + V((0.0, 0.09, 0.09)), cr + V((0.0, 0.21, 0.13)), cr + V((0.0, 0.31, 0.09))],
            [(0.062, 0.042), (0.074, 0.048), (0.052, 0.034), (0.012, 0.010)],
            pal_k="hi",
            pal_tip_k="main",
            tip_idx=5,
            segs=9,
        )
        # Flanking arched kitsune crest locks
        for side in (1, -1):
            _silky_plume(
                [
                    cr + V((0.040 * side, 0.00, 0.00)),
                    cr + V((0.105 * side, 0.08, 0.06)),
                    cr + V((0.165 * side, 0.18, 0.08)),
                    cr + V((0.205 * side, 0.26, 0.04)),
                ],
                [(0.052, 0.036), (0.060, 0.040), (0.042, 0.028), (0.010, 0.009)],
                pal_k="hi",
                pal_tip_k="main",
                tip_idx=5,
                segs=8,
            )
            _silky_plume(
                [
                    cr + V((0.064 * side, 0.02, -0.03)),
                    cr + V((0.132 * side, 0.09, 0.00)),
                    cr + V((0.185 * side, 0.16, -0.01)),
                    cr + V((0.215 * side, 0.22, -0.05)),
                ],
                [(0.044, 0.032), (0.048, 0.034), (0.032, 0.024), (0.009, 0.008)],
                pal_k="main",
                pal_tip_k="gold",
                tip_idx=5,
                segs=8,
            )

    # --- 2. Muscular quadruped fox torso + graceful arched neck + flowing layered neck/chest mane ---
    body.tag = "body"
    chest_p = V((0.0, -0.165, 0.435))
    mid_p = V((0.0, 0.040, 0.405))
    hip_p = V((0.0, 0.250, 0.420))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [chest_p + V((0.0, -0.035, 0.025)), chest_p, mid_p, hip_p, hip_p + V((0.0, 0.045, 0.0))],
            [(0.138, 0.140), (0.172, 0.176), (0.144, 0.142), (0.162, 0.160), (0.118, 0.115)],
            segs=14,
            samples=3,
            pal_fn=lambda k, i: "hi" if (i in core.ring_front_set(14, 2) and k < 6) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Graceful arched kitsune neck bridging chest smoothly into skull
        neck_b = chest_p + V((0.0, -0.02, 0.075))
        neck_m = V((0.0, -0.255, 0.585))
        neck_t = V((0.0, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.30))
        catmull_tube(
            body,
            [neck_b, neck_m, neck_t],
            [(0.128, 0.124), (0.104, 0.100), (0.094, 0.090)],
            segs=12,
            samples=2,
            pal_fn=lambda _k, i: "hi" if i in core.ring_front_set(12, 2) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )

        # Silky layered cream-gold neck & chest mane flowing smoothly down sternum & shoulders
        mane_c = V((0.0, -0.195, 0.478))
        body.sphere(mane_c, 0.142, 0.102, 0.108, "hi", segs=12, rings=6)
        # Central long chest mane locks sweeping smoothly down sternum without horizontal shelf
        for ox, dy_out, len_z, w_m in (
            (0.0, -0.036, 0.250, 0.072),
            (0.066, -0.026, 0.215, 0.058),
            (-0.066, -0.026, 0.215, 0.058),
        ):
            leaf_tube(
                body,
                [
                    mane_c + V((ox * 0.7, -0.015, 0.035)),
                    mane_c + V((ox, dy_out, -len_z * 0.48)),
                    mane_c + V((ox * 0.60, dy_out * 0.35, -len_z)),
                ],
                [w_m * 0.92, w_m * 0.86, 0.014],
                [0.034, 0.028, 0.010],
                "hi",
                "hi",
                segs=8,
                samples=2,
            )
        # Flanking shoulder mane drapes hugging upper forelegs symmetrically
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    mane_c + V((0.07 * side, 0.00, 0.04)),
                    mane_c + V((0.148 * side, 0.04, -0.06)),
                    mane_c + V((0.168 * side, 0.09, -0.16)),
                ],
                [0.064, 0.056, 0.014],
                [0.034, 0.028, 0.010],
                "hi",
                "main",
                segs=8,
                samples=2,
            )

    # --- 3. Muscular yet slender poised fox legs + dainty 3-clawed paws ---
    leg_r = 0.058
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.100 * side, -0.165, 0.41), 0.080, 0.084, 0.080, "main", segs=10, rings=5)
        body.tag = tag
        sh = V((0.116 * side, -0.165, 0.41))
        body.sphere(sh, 0.066, 0.068, 0.066, "main", segs=9, rings=5)
        el = V((0.122 * side, -0.145, 0.23))
        wr = V((0.108 * side, -0.180, 0.038))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(leg_r * 1.24, leg_r * 1.18), (leg_r * 0.88, leg_r * 0.84), (leg_r * 0.72, leg_r * 0.70)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.108 * side, -0.198, 0.0, 0.054, 0.078, 0.030, "main", pal_claw="horn", claw_count=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.102 * side, 0.240, 0.41), 0.084, 0.090, 0.084, "main", segs=10, rings=5)
        body.tag = tag
        hp = V((0.118 * side, 0.240, 0.41))
        body.sphere(hp, 0.070, 0.074, 0.070, "main", segs=9, rings=5)
        kn = V((0.128 * side, 0.205, 0.255))
        hk = V((0.122 * side, 0.285, 0.135))
        an = V((0.116 * side, 0.240, 0.038))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, an],
                [(leg_r * 1.32, leg_r * 1.28), (leg_r * 0.96, leg_r * 0.92), (leg_r * 0.78, leg_r * 0.75), (leg_r * 0.70, leg_r * 0.68)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.116 * side, 0.222, 0.0, 0.054, 0.078, 0.030, "main", pal_claw="horn", claw_count=3)

    # --- 4. 9 magnificent, long, sinuous, sweeping golden-cream tails tipped in fiery vermilion-orange ---
    body.tag = "tail"
    rump = V((0.0, 0.285, 0.425))
    with mat_slot(body, "matte"):
        body.sphere(rump, 0.104, 0.104, 0.098, "main", segs=10, rings=5)
        # 5 sweeping lower/outer tails + 4 soaring upper/inner tails radiating gracefully backward & up in S-waves
        # (az_deg, reach_x, reach_y, lift_mid, lift_tip, wave_x, flare_y)
        tail_specs = (
            (-76.0, 0.58, 0.28, 0.10, 0.42, -0.07, 0.08),
            (-40.0, 0.52, 0.48, 0.16, 0.52, -0.05, 0.10),
            (0.0,   0.00, 0.58, 0.20, 0.56,  0.00, 0.12),
            (40.0,  0.52, 0.48, 0.16, 0.52,  0.05, 0.10),
            (76.0,  0.58, 0.28, 0.10, 0.42,  0.07, 0.08),
            (-56.0, 0.46, 0.36, 0.26, 0.64,  0.06, 0.06),
            (-20.0, 0.28, 0.44, 0.32, 0.72,  0.04, 0.08),
            (20.0,  0.28, 0.44, 0.32, 0.72, -0.04, 0.08),
            (56.0,  0.46, 0.36, 0.26, 0.64, -0.06, 0.06),
        )
        for az_deg, reach, back, lift_mid, lift_tip, wave_x, flare_y in tail_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            p0 = rump + V((sx * 0.032, 0.0, 0.0))
            p1 = rump + V((sx * reach * 0.34 + wave_x, sy * back * 0.36, lift_mid * 0.42))
            p2 = rump + V((sx * reach * 0.72 - wave_x * 0.8, sy * back * 0.78, lift_mid * 1.05))
            p3 = rump + V((sx * reach * 0.96 + wave_x * 0.6, sy * back * 0.98, lift_tip * 0.76))
            p4 = rump + V((sx * reach * 1.06 - wave_x * 0.3, sy * back * 1.06 + flare_y * 0.6, lift_tip * 1.00))
            p5 = rump + V((sx * reach * 1.12 + wave_x * 0.5, sy * back * 1.12 + flare_y, lift_tip * 1.14))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4, p5],
                [
                    (0.052, 0.050),
                    (0.084, 0.078),
                    (0.098, 0.090),
                    (0.076, 0.070),
                    (0.038, 0.036),
                    (0.008, 0.008),
                ],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "vermilion" if k >= 8 else ("flame" if k == 7 else ("hi" if k >= 4 else "main")),
                cap_start="main",
                cap_end="vermilion",
                up_hint=V((0.0, 0.0, 1.0)),
            )

    bones = [
        ("Root", None, (0.0, 0.03, 0.34), (0.0, 0.03, 0.41)),
        ("Body", "Root", (0.0, 0.03, 0.41), (0.0, -0.165, 0.435)),
        ("Head", "Body", (0.0, -0.165, 0.435), (0.0, head_c[1], head_c[2] + head_r[2] + 0.08)),
        ("Tail", "Body", tuple(rump), (0.0, 0.72, 0.84)),
        ("Arm.L", "Root", (0.114, -0.165, 0.41), (0.118, -0.180, 0.02)),
        ("Arm.R", "Root", (-0.114, -0.165, 0.41), (-0.118, -0.180, 0.02)),
        ("Leg.L", "Root", (0.118, 0.240, 0.41), (0.118, 0.240, 0.02)),
        ("Leg.R", "Root", (-0.118, 0.240, 0.41), (-0.118, 0.240, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


CUSTOM_BUILDERS = {
    "clefablejoe": build_clefable,
    "vulpixjoe": build_vulpix,
    "ninetalesjoe": build_ninetales,
    "jigglypuffjoe": build_jigglypuff,
    "wigglytuffjoe": build_wigglytuff,
    "zubatjoe": build_zubat,
    "golbatjoe": build_golbat,
    "oddishjoe": build_oddish,
    "gloomjoe": build_gloom,
    "vileplumejoe": build_vileplume,
}
