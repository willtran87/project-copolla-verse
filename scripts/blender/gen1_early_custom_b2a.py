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


def _angled_oval_foot(
    part: core.Part,
    side: int,
    tag: str,
    x: float,
    y: float,
    rx: float,
    ry: float,
    rz: float,
    yaw_deg: float,
    pal: str,
    segs: int = 14,
    rings: int = 7,
):
    """Grounded rounded oval foot splayed symmetrically outward by `yaw_deg * side`."""
    part.tag = tag
    c = V((x * side, y, rz))
    ang = math.radians(yaw_deg * side)
    ca, sa = math.cos(ang), math.sin(ang)

    def _rot(lx: float, ly: float, lz: float) -> Vector:
        return c + V((lx * ca - ly * sa, lx * sa + ly * ca, lz))

    bot = part.vert(_rot(0.0, 0.0, -rz))
    top = part.vert(_rot(0.0, 0.0, rz))
    ring_verts = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        cp, sp = math.cos(phi), math.sin(phi)
        row = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            row.append(part.vert(_rot(rx * cp * math.cos(th), ry * cp * math.sin(th), rz * sp)))
        ring_verts.append(row)
    for s in range(segs):
        sn = (s + 1) % segs
        part.face((bot, ring_verts[0][sn], ring_verts[0][s]), pal)
        part.face((ring_verts[-1][s], ring_verts[-1][sn], top), pal)
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            part.face((a[s], a[sn], b[sn], b[s]), pal)


def _puff_ear(
    part: core.Part,
    ear_pts: list[tuple[tuple[float, float, float], float, float, float]],
    ear_segs: int,
    front_hw: int,
    in_rows: tuple[int, ...],
    pal_out: str,
    pal_in: str,
):
    """Symmetric cupped triangular/rabbit ear lofted along `(pt, w, th, cup_k)` rings."""
    ear_front = core.ring_front_set(ear_segs, front_hw)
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
        vr = part.loft(
            rings,
            lambda k, i, fs=ear_front: pal_in if (k in in_rows and i in fs) else pal_out,
            closed=True,
            cap_start=pal_out,
        )
        p_end = V((ear_pts[-1][0][0] * side, ear_pts[-1][0][1], ear_pts[-1][0][2]))
        p_prev = V((ear_pts[-2][0][0] * side, ear_pts[-2][0][1], ear_pts[-2][0][2]))
        tip_dir = (p_end - p_prev).normalized()
        part.fan(vr[-1], p_end + tip_dir * ear_pts[-1][2] * 0.85, pal_out)


def _puff_arm(part: core.Part, side: int, tag: str, sh, el, hand, r_sh: float, r_hand: float, pal: str, segs: int = 12):
    """Smooth faceted stubby arm with rounded shoulder and paw."""
    part.tag = tag
    sh_v, el_v, hd_v = [V((q[0] * side, q[1], q[2])) for q in (sh, el, hand)]
    part.sphere(sh_v, r_sh * 1.06, r_sh * 1.06, r_sh * 1.02, pal, segs=segs, rings=6)
    r_mid = (r_sh + r_hand) * 0.52
    catmull_tube(
        part,
        [sh_v, el_v, hd_v],
        [(r_sh, r_sh * 0.96), (r_mid, r_mid * 0.96), (r_hand, r_hand * 0.96)],
        segs=segs,
        samples=2,
        pal_fn=pal,
        cap_start=pal,
        cap_end=pal,
    )
    part.sphere(hd_v, r_hand * 1.12, r_hand * 1.08, r_hand * 1.04, pal, segs=segs, rings=6)


def _loft_closed_pole_body(part: core.Part, sec: core.Sec, segs: int, pal_fn, c_z: float, r_z_bot: float, r_z_top: float, pal_bot: str = "main", pal_top: str = "main"):
    """Loft a `core.Sec` body with smooth faceted pole fans instead of flat n-gon caps."""
    rings = [sec.ring(z, segs) for z in sec.z]
    vr = part.loft(rings, pal_fn, closed=True)
    part.fan(vr[0], V((0.0, sec.col(sec.z[0], 0), c_z - r_z_bot)), pal_bot, flip=True)
    part.fan(vr[-1], V((0.0, sec.col(sec.z[-1], 0), c_z + r_z_top)), pal_top, flip=False)


# ======================================================================================
# Jigglypuff / Wigglytuff / Clefable (pink 'puff' family: seamless egg body + flush Joe face)
# ======================================================================================
def build_jigglypuff(spec: dict):
    # Luscious ultra-plush faceted rosy-pink balloon orb (32-seg x 17-ring spherical body with pole fans),
    # deeply seated triangular dark-lined cat ears, full sculpted 3D curled forehead hair swirl tuft
    # perched snugly above Joe's brow, soft pudgy arms, and cute grounded oval pink feet.
    c = (0.0, 0.0, 0.412)
    r = (0.396, 0.366, 0.366)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#3b2835", "curl": "#fbb9d2"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r[0] + 0.005, r[1] + 0.005, r[2] + 0.005),
        flush_scale=(0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )
    body.tag = "body"
    lat_degs = (-79.0, -70.0, -60.0, -50.0, -40.0, -30.0, -20.0, -10.0, 0.0, 10.0, 20.0, 30.0, 40.0, 50.0, 60.0, 70.0, 79.0)
    jig_sec = core.Sec(
        [
            (
                c[2] + r[2] * math.sin(math.radians(a)),
                0.0,
                r[0] * math.cos(math.radians(a)),
                r[1] * math.cos(math.radians(a)),
                (r[1] + 0.006) * math.cos(math.radians(a)),
            )
            for a in lat_degs
        ],
        pf=0.97,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, jig_sec, 32, lambda _k, _i: "main", c[2], r[2], r[2])

    # Deeply seated plush triangular dark-lined cat ears
    body.tag = "body"
    ear_pts = [
        ((0.148, 0.014, 0.548), 0.172, 0.112, 0.0),
        ((0.195, 0.004, 0.628), 0.164, 0.104, 0.20),
        ((0.244, -0.004, 0.704), 0.142, 0.088, 0.34),
        ((0.294, -0.010, 0.776), 0.108, 0.066, 0.36),
        ((0.340, -0.016, 0.836), 0.068, 0.042, 0.26),
        ((0.368, -0.020, 0.868), 0.036, 0.024, 0.12),
        ((0.382, -0.022, 0.884), 0.016, 0.014, 0.0),
    ]
    with mat_slot(body, "matte"):
        _puff_ear(body, ear_pts, ear_segs=28, front_hw=4, in_rows=(2, 3, 4), pal_out="main", pal_in="earin")

    # Full sculpted 3D curled forehead hair swirl tuft perched snugly above Joe's brow (zero gap)
    with mat_slot(body, "matte"):
        curl_pts = [
            V((0.024, -0.028, 0.728)),
            V((-0.022, -0.138, 0.798)),
            V((-0.102, -0.214, 0.780)),
            V((-0.116, -0.252, 0.724)),
            V((-0.048, -0.278, 0.684)),
            V((0.048, -0.274, 0.692)),
            V((0.096, -0.246, 0.740)),
            V((0.060, -0.236, 0.784)),
            V((-0.006, -0.246, 0.780)),
            V((-0.026, -0.260, 0.744)),
        ]
        curl_rads = [
            (0.062, 0.056),
            (0.074, 0.064),
            (0.076, 0.066),
            (0.068, 0.058),
            (0.060, 0.052),
            (0.054, 0.046),
            (0.046, 0.040),
            (0.040, 0.036),
            (0.034, 0.030),
            (0.028, 0.025),
        ]
        catmull_tube(body, curl_pts, curl_rads, segs=14, samples=3, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(curl_pts[-1], 0.028, 0.028, 0.028, "main", segs=10, rings=5)

    # Soft pudgy arms & cute grounded oval pink feet
    with mat_slot(body, "matte"):
        _puff_arm(body, 1, "arm_l", (0.335, -0.040, 0.402), (0.414, -0.112, 0.432), (0.464, -0.162, 0.460), 0.082, 0.062, "main", segs=14)
        _puff_arm(body, -1, "arm_r", (0.335, -0.040, 0.402), (0.414, -0.112, 0.432), (0.464, -0.162, 0.460), 0.082, 0.062, "main", segs=14)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            _angled_oval_foot(body, side, tag, 0.152, -0.138, 0.086, 0.144, 0.056, 20.0, "main", segs=18, rings=8)
    body.tag = "tail"
    body.sphere((0.0, 0.334, 0.240), 0.024, 0.024, 0.024, "main", segs=8, rings=4)

    bones = mk_bones(
        hip_z=0.22,
        top_z=0.58,
        head=(0.0, 0.0, 0.88),
        arm_l=((0.335, -0.040, 0.402), (0.464, -0.162, 0.460)),
        leg_x=0.152,
        tail=((0.0, 0.30, 0.24), (0.0, 0.36, 0.245)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.24, 0.412))


def build_wigglytuff(spec: dict):
    # Plump, smooth-pear Gen-1 Wigglytuff fairy balloon (32-seg jewel-faceted body),
    # sleek flush oval cream-white belly patch (strictly L/R symmetric, zero shelf),
    # tall plush dark-lined rabbit ears deeply seated in skull, snug spiral forehead curl,
    # and soft rounded stubby pink arms & feet.
    head_c = (0.0, -0.032, 0.560)
    head_r = (0.314, 0.298, 0.246)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#4c2836", "curl": "#fbc4d8", "belly_white": "#fdf8f5"},
        face_mode="flush",
        flush_c=head_c,
        flush_r=(head_r[0] + 0.004, head_r[1] + 0.004, head_r[2] + 0.004),
        flush_scale=(0.72, 0.70),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    pal["main"] = "#f7b1cb"
    pal["dark"] = "#cf7596"
    core.set_palette(pal)

    body.tag = "body"
    segs = 32
    wig_sec = core.Sec(
        [
            (0.056, 0.022, 0.215, 0.188, 0.208),
            (0.094, 0.016, 0.326, 0.276, 0.290),
            (0.144, 0.008, 0.394, 0.328, 0.336),
            (0.202, 0.000, 0.412, 0.344, 0.348),
            (0.268, -0.006, 0.398, 0.336, 0.340),
            (0.336, -0.012, 0.372, 0.318, 0.322),
            (0.404, -0.018, 0.348, 0.304, 0.306),
            (0.474, -0.024, 0.328, 0.296, 0.294),
            (0.556, -0.028, 0.312, 0.292, 0.282),
            (0.616, -0.026, 0.292, 0.274, 0.264),
            (0.674, -0.022, 0.256, 0.240, 0.234),
            (0.724, -0.018, 0.202, 0.188, 0.186),
            (0.764, -0.014, 0.132, 0.124, 0.122),
            (0.790, -0.010, 0.068, 0.064, 0.064),
        ],
        pf=0.96,
        pb=1.01,
    )

    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, wig_sec, segs, "main", 0.424, 0.376, 0.378)

        # Sleek flush oval cream-white belly patch conforming strictly symmetrically to pear surface
        belly_zc, belly_hz, belly_hth = 0.258, 0.160, 0.67
        n_b = 20

        def _belly_surf(r_u: float, a: float, off: float) -> Vector:
            th = -math.pi / 2 + belly_hth * r_u * math.cos(a)
            zv = belly_zc + belly_hz * r_u * math.sin(a)
            p0 = wig_sec.pt(th, zv)
            dp_th = wig_sec.pt(th + 0.01, zv) - wig_sec.pt(th - 0.01, zv)
            dp_z = wig_sec.pt(th, min(0.78, zv + 0.005)) - wig_sec.pt(th, max(0.06, zv - 0.005))
            nrm = dp_th.cross(dp_z)
            if nrm.length < 1e-6 or nrm.y > 0.0:
                nrm = V((math.cos(th), math.sin(th), 0.0))
            nrm.normalize()
            return p0 + nrm * off

        b_rings = [
            [_belly_surf(r_u, 2.0 * math.pi * i / n_b, off) for i in range(n_b)]
            for r_u, off in ((1.00, -0.005), (0.94, 0.0055), (0.72, 0.0068), (0.38, 0.0072))
        ]
        vr_b = body.loft(b_rings, "belly_white", closed=True)
        body.fan(vr_b[-1], _belly_surf(0.0, 0.0, 0.0075), "belly_white", closed=True, flip=False)

    body.tag = "body"
    # Tall plush dark-lined rabbit ears deeply seated in skull and gracefully splayed outward
    ear_pts = [
        ((0.140, -0.012, 0.638), 0.118, 0.090, 0.0),
        ((0.192, -0.008, 0.742), 0.132, 0.088, 0.24),
        ((0.252, -0.004, 0.858), 0.134, 0.082, 0.34),
        ((0.312, 0.002, 0.972), 0.118, 0.070, 0.34),
        ((0.364, 0.008, 1.068), 0.088, 0.052, 0.26),
        ((0.398, 0.012, 1.128), 0.052, 0.034, 0.14),
        ((0.414, 0.014, 1.156), 0.026, 0.020, 0.0),
    ]
    with mat_slot(body, "matte"):
        _puff_ear(body, ear_pts, ear_segs=24, front_hw=3, in_rows=(1, 2, 3, 4), pal_out="main", pal_in="earin")

    # Fluffy sculpted spiral pink forehead curl tuft nestled snugly against brow (zero side-view gap)
    with mat_slot(body, "matte"):
        tuft_pts = [
            V((0.028, -0.020, 0.752)),
            V((-0.018, -0.125, 0.818)),
            V((-0.098, -0.198, 0.798)),
            V((-0.112, -0.236, 0.746)),
            V((-0.044, -0.256, 0.718)),
            V((0.050, -0.252, 0.724)),
            V((0.096, -0.222, 0.768)),
            V((0.062, -0.212, 0.810)),
            V((-0.004, -0.222, 0.806)),
            V((-0.026, -0.234, 0.772)),
        ]
        tuft_rads = [
            (0.058, 0.052),
            (0.070, 0.062),
            (0.072, 0.064),
            (0.064, 0.056),
            (0.056, 0.050),
            (0.050, 0.044),
            (0.044, 0.038),
            (0.038, 0.034),
            (0.032, 0.028),
            (0.025, 0.023),
        ]
        catmull_tube(body, tuft_pts, tuft_rads, segs=12, samples=3, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(tuft_pts[-1], 0.025, 0.025, 0.025, "main", segs=10, rings=5)

    # Soft rounded stubby pink arms & grounded rounded pink feet
    with mat_slot(body, "matte"):
        _puff_arm(body, 1, "arm_l", (0.318, -0.040, 0.408), (0.410, -0.095, 0.398), (0.466, -0.140, 0.392), 0.078, 0.060, "main")
        _puff_arm(body, -1, "arm_r", (0.318, -0.040, 0.408), (0.410, -0.095, 0.398), (0.466, -0.140, 0.392), 0.078, 0.060, "main")
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            _angled_oval_foot(body, side, tag, 0.162, -0.180, 0.086, 0.126, 0.054, 22.0, "main")
    body.tag = "tail"
    body.sphere((0.0, 0.320, 0.165), 0.055, 0.055, 0.050, "main", segs=8, rings=4)

    bones = mk_bones(
        hip_z=0.18,
        top_z=0.58,
        head=(0.0, -0.02, 0.98),
        arm_l=((0.318, -0.040, 0.408), (0.466, -0.140, 0.392)),
        leg_x=0.162,
        tail=((0.0, 0.28, 0.165), (0.0, 0.38, 0.175)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.28, 0.560))


def build_clefable(spec: dict):
    # Plump, fuller pear-shaped blush-pink Gen-1 Clefable moon-fairy matching v52 Wigglytuff craft:
    # 32-seg x 15-ring jewel-faceted body with pole fans, fuller swept 3D coiled forehead curl cleanly
    # above Joe's face, tall plush dark-brown-tipped pointed fairy ears deeply seated in skull,
    # expressive raised hands, larger iconic 3-pointed scalloped fairy/bat back wings fanning proudly
    # behind shoulders (zero wing clipping), sturdy fairy feet, and a lush coiled spiral pink tail.
    head_c = (0.0, -0.032, 0.620)
    head_r = (0.298, 0.284, 0.258)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "tip": "#3b232b",
            "earin": "#e79cb8",
            "wing": "#f2a4c2",
            "wing_trim": "#dc7fa4",
            "wing_dk": "#c2648b",
            "toenail": "#e57aa2",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=(head_r[0] + 0.005, head_r[1] + 0.005, head_r[2] + 0.005),
        flush_scale=(0.70, 0.70),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    segs = 32

    def _fairy_wing(side: int):
        """Larger iconic 3-pointed scalloped fairy/bat back wing fanning proudly behind shoulders without clipping ears or arms."""
        ctrl_pts = [
            V((0.108, 0.215, 0.566)),   # upper root
            V((0.230, 0.266, 0.688)),
            V((0.365, 0.318, 0.775)),
            V((0.468, 0.356, 0.806)),   # TOP LOBE TIP (rounded-pointed)
            V((0.486, 0.362, 0.778)),
            V((0.435, 0.338, 0.702)),
            V((0.342, 0.296, 0.626)),   # UPPER SCALLOP NOTCH
            V((0.462, 0.348, 0.610)),
            V((0.556, 0.388, 0.576)),   # MIDDLE LOBE TIP
            V((0.564, 0.390, 0.546)),
            V((0.468, 0.350, 0.484)),
            V((0.326, 0.290, 0.448)),   # LOWER SCALLOP NOTCH
            V((0.408, 0.326, 0.398)),
            V((0.456, 0.348, 0.352)),   # BOTTOM LOBE TIP
            V((0.438, 0.340, 0.334)),
            V((0.328, 0.294, 0.336)),
            V((0.145, 0.222, 0.378)),   # lower root
        ]
        perim = [V((p.x * side, p.y, p.z)) for p in ctrl_pts]
        if side < 0:
            perim = perim[::-1]
        hub = V((0.135 * side, 0.228, 0.498))

        n_front = V((0.30 * side, -0.95, 0.08)).normalized()

        layers_front = [
            (0.26, 0.032, "wing"),
            (0.58, 0.026, "wing"),
            (0.80, 0.019, "wing_trim"),
            (0.94, 0.010, "wing_trim"),
        ]
        layers_back = [
            (0.94, -0.010, "wing_dk"),
            (0.80, -0.019, "wing_trim"),
            (0.58, -0.026, "wing"),
            (0.26, -0.032, "wing"),
        ]

        front_rings = [
            [hub + (p - hub) * s + n_front * th for p in perim]
            for s, th, _ in layers_front
        ]
        rim_ring = [p for p in perim]
        back_rings = [
            [hub + (p - hub) * s + n_front * th for p in perim]
            for s, th, _ in layers_back
        ]
        all_rings = front_rings + [rim_ring] + back_rings
        ring_pals = (
            [p for _, _, p in layers_front]
            + ["wing_trim"]
            + [p for _, _, p in layers_back]
        )
        v0 = perim[0] - hub
        v1 = perim[1] - hub
        if v0.cross(v1).dot(n_front) < 0:
            all_rings = [r[::-1] for r in all_rings]

        vr = [[body.vert(q) for q in r] for r in all_rings]
        body.skin(vr, lambda k, _i: ring_pals[k], closed=True)
        hub_front = hub + n_front * 0.036
        hub_back = hub - n_front * 0.036
        body.fan(vr[0], hub_front, "wing", closed=True, flip=True)
        body.fan(vr[-1], hub_back, "wing", closed=True, flip=False)

    # --- 1. Plump fuller pear-shaped blush-pink torso + rounded cheeks/head (32 segs x 15 rings) ---
    clef_sec = core.Sec(
        [
            (0.068, 0.020, 0.210, 0.186, 0.200),
            (0.112, 0.022, 0.320, 0.270, 0.286),
            (0.172, 0.018, 0.378, 0.322, 0.334),
            (0.244, 0.012, 0.386, 0.330, 0.340),
            (0.320, 0.004, 0.370, 0.318, 0.326),
            (0.398, -0.006, 0.346, 0.298, 0.308),
            (0.474, -0.016, 0.324, 0.284, 0.294),
            (0.548, -0.022, 0.308, 0.282, 0.286),
            (0.620, -0.026, 0.298, 0.280, 0.278),
            (0.684, -0.024, 0.280, 0.262, 0.260),
            (0.742, -0.020, 0.244, 0.228, 0.228),
            (0.792, -0.015, 0.190, 0.178, 0.178),
            (0.832, -0.010, 0.124, 0.116, 0.116),
            (0.858, -0.006, 0.064, 0.060, 0.060),
        ],
        pf=0.96,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, clef_sec, segs, lambda _k, _i: "main", 0.464, 0.412, 0.412)

        # --- 2. Tall plush dark-brown-tipped sculpted fairy ears deeply seated in skull ---
        ear_pts = [
            ((0.132, -0.006, 0.678), 0.146, 0.098, 0.0),
            ((0.202, -0.008, 0.768), 0.156, 0.092, 0.18),
            ((0.282, -0.012, 0.866), 0.140, 0.078, 0.24),
            ((0.360, -0.016, 0.958), 0.106, 0.058, 0.22),
            ((0.424, -0.022, 1.032), 0.064, 0.038, 0.14),
            ((0.470, -0.026, 1.084), 0.028, 0.020, 0.04),
            ((0.494, -0.028, 1.112), 0.012, 0.010, 0.0),
        ]
        ear_segs = 24
        ear_front = core.ring_front_set(ear_segs, 4)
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

            def _epal(k, i, fs=ear_front):
                if k >= 3:
                    return "tip"
                return "earin" if (k in (1, 2) and i in fs) else "main"

            vr_e = body.loft(rings, _epal, closed=True, cap_start="main")
            p_end = V((ear_pts[-1][0][0] * side, ear_pts[-1][0][1], ear_pts[-1][0][2]))
            p_prev = V((ear_pts[-2][0][0] * side, ear_pts[-2][0][1], ear_pts[-2][0][2]))
            tip_dir = (p_end - p_prev).normalized()
            body.fan(vr_e[-1], p_end + tip_dir * 0.014, "tip")

        # --- 3. Fuller swept 3D curled forehead curl cleanly seated ABOVE Joe's face (zero gap) ---
        curl_pts = [
            V((0.030, -0.028, 0.816)),
            V((-0.022, -0.140, 0.892)),
            V((-0.108, -0.212, 0.876)),
            V((-0.124, -0.246, 0.822)),
            V((-0.050, -0.264, 0.794)),
            V((0.052, -0.260, 0.802)),
            V((0.104, -0.230, 0.848)),
            V((0.066, -0.220, 0.892)),
            V((-0.004, -0.232, 0.888)),
            V((-0.028, -0.244, 0.852)),
        ]
        curl_rads = [
            (0.058, 0.052),
            (0.070, 0.062),
            (0.072, 0.064),
            (0.064, 0.056),
            (0.056, 0.050),
            (0.050, 0.044),
            (0.044, 0.038),
            (0.038, 0.034),
            (0.032, 0.028),
            (0.025, 0.022),
        ]
        catmull_tube(body, curl_pts, curl_rads, segs=14, samples=3, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(curl_pts[-1], 0.025, 0.025, 0.025, "main", segs=10, rings=5)

    # --- 4. Expressive raised arms with 3 sculpted tapered fairy fingers ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.296 * side, -0.024, 0.448), 0.092, 0.088, 0.086, "main", segs=14, rings=6)
        _puff_arm(body, side, tag, (0.302, -0.024, 0.448), (0.412, -0.084, 0.504), (0.496, -0.142, 0.574), 0.086, 0.064, "main", segs=14)
        body.tag = tag
        hd = V((0.496 * side, -0.142, 0.574))
        with mat_slot(body, "matte"):
            for dx, dy, dz in (
                (0.008, -0.034, 0.058),
                (0.046, -0.024, 0.044),
                (0.060, -0.010, 0.010),
            ):
                f_b = hd + V((dx * 0.25 * side, dy * 0.25, dz * 0.25))
                f_t = hd + V((dx * side, dy, dz))
                body.limb([(f_b, 0.026, 0.024), (f_t, 0.014, 0.014)], "main", segs=8, cap_start="main", cap_end="main")
                body.sphere(f_t, 0.014, 0.014, 0.014, "main", segs=8, rings=4)

    # --- 5. Larger iconic 3-pointed scalloped fairy/bat back wings fanning proudly behind shoulders ---
    body.tag = "body"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.128 * side, 0.214, 0.498), 0.078, 0.056, 0.092, "wing_trim", segs=12, rings=5)
            _fairy_wing(side)

    # --- 6. Sturdy grounded fairy legs & oval feet with cleanly seated pink toenail pads ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.158 * side, -0.028, 0.185), 0.098, 0.094, 0.088, "main", segs=14, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [(V((0.158 * side, -0.028, 0.195)), 0.086), (V((0.162 * side, -0.068, 0.052)), 0.074)],
                "main",
                segs=14,
                cap_start="main",
                cap_end="main",
            )
            _angled_oval_foot(body, side, tag, 0.164, -0.102, 0.094, 0.136, 0.054, 16.0, "main", segs=18, rings=8)
            ang_f = math.radians(16.0 * side)
            ca_f, sa_f = math.cos(ang_f), math.sin(ang_f)
            fc = V((0.164 * side, -0.102, 0.054))
            for lx, ly in ((-0.044, -0.108), (0.000, -0.122), (0.044, -0.108)):
                rx_w = lx * ca_f - ly * sa_f
                ry_w = lx * sa_f + ly * ca_f
                body.sphere(fc + V((rx_w, ry_w, -0.012)), 0.019, 0.020, 0.014, "toenail", segs=8, rings=4)

    # --- 7. Lush coiled spiral pink tail parented to Body ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        t_root = V((0.0, 0.215, 0.275))
        body.sphere(t_root, 0.104, 0.100, 0.096, "main", segs=14, rings=6)
        t_center = V((0.0, 0.435, 0.445))
        t_pts = [t_root, V((0.0, 0.355, 0.265))]
        t_rads = [(0.100, 0.096), (0.108, 0.102)]
        n_tail = 20
        for i in range(n_tail + 1):
            t = i / n_tail
            ang = -math.pi * 0.56 + 1.44 * 2.0 * math.pi * t
            r = 0.185 * (0.15 ** (t ** 1.05))
            p = t_center + V((0.0, math.cos(ang) * r, math.sin(ang) * r))
            t_pts.append(p)
            rr = 0.106 * (1.0 - 0.68 * t)
            t_rads.append((rr, rr * 0.94))
        catmull_tube(
            body,
            t_pts,
            t_rads,
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        body.sphere(t_pts[-1], 0.034, 0.034, 0.034, "main", segs=10, rings=5)

    bones = mk_bones(
        hip_z=0.21,
        top_z=0.620,
        head=(0.0, -0.02, 1.02),
        arm_l=((0.302, -0.024, 0.448), (0.496, -0.142, 0.574)),
        leg_x=0.160,
        tail=((0.0, 0.215, 0.275), (0.0, 0.47, 0.47)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_vulpix(spec: dict):
    # Sleek, adorable Gen-1 Vulpix (#037) matching v46 ninetalesjoe craft:
    # - Slender russet-brown fox body with smooth clean cream chest/belly (ZERO poke-through)
    # - Tapered graceful fox legs with dark-brown socks & dainty paws
    # - Crisp dark-lined pointed fox ears deeply seated + delicate fox cheek tufts
    # - Lush 3-plume curled fiery-orange forehead bangs cleanly seated above Joe's face
    # - Wide 3D sweeping fan of 6 generously coiled spiral burnt-orange tails
    head_c = (0.0, -0.275, 0.495)
    head_r = (0.160, 0.150, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream": "#f5e6ce",
            "paw": "#4d1d12",
            "ear_in": "#38140c",
            "bang": "#e26828",
            "tail_o": "#ee7c32",
            "tail_hi": "#faa048",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _smooth_spiral_tail(
        lead_pts: list[Vector],
        lead_rads: list[tuple[float, float]],
        coil_center: Vector,
        u_vec: Vector,
        v_vec: Vector,
        r0: float,
        r_end: float,
        ang_start: float,
        ang_sweep: float,
        rad_coil_base: float,
        rad_coil_peak: float,
        rad_tip: float,
        pal_fn,
        cap_start: str,
        cap_end: str,
        segs: int = 11,
        n_coil_steps: int = 18,
        samples: int = 2,
    ):
        u_n = u_vec.normalized()
        v_n = v_vec.normalized()
        pts = list(lead_pts)
        rads = list(lead_rads)
        for i in range(n_coil_steps + 1):
            t = i / n_coil_steps
            ang = ang_start + t * ang_sweep
            r = r0 * ((r_end / max(1e-4, r0)) ** (t ** 1.04))
            p = coil_center + u_n * (math.cos(ang) * r) + v_n * (math.sin(ang) * r)
            pts.append(p)
            swell = math.sin(math.pi * min(1.0, t * 0.80))
            rr = rad_coil_base * (1.0 - t) + rad_coil_peak * swell * 0.45 + rad_tip * (t ** 1.15)
            rads.append((rr, rr * 0.94))
        catmull_tube(
            body,
            pts,
            rads,
            segs=segs,
            samples=samples,
            pal_fn=pal_fn,
            cap_start=cap_start,
            cap_end=cap_end,
            up_hint=u_n.cross(v_n),
        )
        body.sphere(pts[-1], rad_tip * 1.12, rad_tip * 1.12, rad_tip * 1.12, cap_end, segs=6, rings=4)

    # --- 1. Head: dainty fox cheeks, deeply seated dark-lined fox ears, lush 3-plume curled fiery-orange bangs ---
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Subtle tucked cheek fluff behind jawline cleanly framing face (zero clipping)
            body.sphere((0.084 * side, hy - 0.012, hz - 0.046), 0.052, 0.052, 0.040, "main", segs=10, rings=5)
            body.fur_plume(
                V((0.072 * side, hy + 0.012, hz - 0.040)),
                V((0.114 * side, hy + 0.052, hz - 0.056)),
                V((0.124 * side, hy + 0.088, hz - 0.074)),
                0.062,
                0.038,
                "main",
                "hi",
                segs=6,
            )
            # Crisp dark-lined pointed triangular fox ears deeply seated inside skull
            body.sphere((0.080 * side, hy + 0.014, hz + 0.082), 0.048, 0.048, 0.046, "main", segs=8, rings=5)
            ear_path = [
                V((0.072 * side, hy + 0.014, hz + 0.070)),
                V((0.158 * side, hy + 0.022, hz + 0.194)),
                V((0.236 * side, hy + 0.036, hz + 0.302)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.082, 0.072, 0.012],
                [0.038, 0.028, 0.009],
                "main",
                "ear_in",
                trough=0.024,
                hint=(0.14 * side, -0.96, 0.14),
                tip_from=0.74,
                pal_tip="paw",
                segs=12,
                samples=3,
            )

        # Lush 3-plume curled fiery-orange forehead bangs curving gracefully forward & outward (ZERO stiff vertical tubes!)
        scalp_root = V((hx, hy + 0.008, hz + head_r[2] * 0.72))
        body.sphere(scalp_root, 0.082, 0.076, 0.042, "bang", segs=10, rings=5)
        # Central sweeping forward-curling crest + two graceful side curls framing the upper brow
        bang_specs = (
            # (base_off, mid_off, coil_off, u_vec, v_vec, r0, r_end, ang0, ang_sweep, rb, rp, rt)
            (
                V((0.000, -0.010, -0.008)),
                V((0.004, -0.068, 0.032)),
                V((0.012, -0.038, 0.098)),
                V((0.25, -0.96, 0.0)).normalized(),
                V((0.0, 0.0, 1.0)),
                0.056, 0.011, -math.pi * 0.55, 2.55 * math.pi, 0.038, 0.046, 0.013,
            ),
            (
                V((0.022, -0.002, -0.012)),
                V((0.074, -0.048, 0.020)),
                V((0.092, -0.018, 0.076)),
                V((0.76, -0.65, 0.0)).normalized(),
                V((0.18, 0.0, 1.0)).normalized(),
                0.046, 0.010, -math.pi * 0.55, 2.45 * math.pi, 0.030, 0.036, 0.011,
            ),
            (
                V((-0.022, -0.002, -0.012)),
                V((-0.074, -0.048, 0.020)),
                V((-0.092, -0.018, 0.076)),
                V((-0.76, -0.65, 0.0)).normalized(),
                V((-0.18, 0.0, 1.0)).normalized(),
                0.046, 0.010, -math.pi * 0.55, 2.45 * math.pi, 0.030, 0.036, 0.011,
            ),
        )
        for b_off, m_off, c_off, u_v, v_v, r0, r_end, ang0, sweep, rb, rp, rt in bang_specs:
            _smooth_spiral_tail(
                [scalp_root + b_off, scalp_root + m_off],
                [(rb, rb * 0.94), (rp * 0.94, rp * 0.90)],
                scalp_root + c_off,
                u_v,
                v_v,
                r0,
                r_end,
                ang0,
                sweep,
                rp,
                rp,
                rt,
                lambda k, _i: "tail_hi" if k >= 20 else ("tail_o" if k >= 8 else "bang"),
                "bang",
                "tail_hi",
                segs=10,
                n_coil_steps=14,
                samples=2,
            )

    # --- 2. Slender russet-brown fox body + graceful arched neck + smooth clean cream underbelly ---
    body.tag = "body"
    segs_t = 18
    spine_ctrl = [
        V((0.0, -0.205, 0.345)),  # proud lifted fox chest
        V((0.0, -0.105, 0.324)),  # sleek chest-to-waist arch
        V((0.0, 0.025, 0.318)),   # slender fox waist
        V((0.0, 0.165, 0.328)),   # muscular fox haunches
        V((0.0, 0.270, 0.320)),   # tapered fox rump
    ]
    spine_rads = [
        (0.114, 0.118),
        (0.128, 0.124),
        (0.112, 0.108),
        (0.130, 0.124),
        (0.094, 0.090),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=segs_t,
            samples=3,
            pal_pos_fn=lambda _k, _i, c, pos: "cream" if (pos.z < c.z - 0.045 and -0.18 <= pos.y <= 0.16) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((0.0, 0.0, -1.0)),
        )
        # Graceful arched fox neck bridging russet chest smoothly into skull
        catmull_tube(
            body,
            [V((0.0, -0.180, 0.348)), V((0.0, -0.236, 0.415)), V((0.0, hy + 0.014, hz - head_r[2] * 0.28))],
            [(0.100, 0.100), (0.086, 0.084), (0.080, 0.078)],
            segs=14,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )

    # --- 3. Slender fox limbs with dark-brown lower socks & tapered graceful dark-tipped paws ---
    leg_r = 0.042
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.082 * side, -0.155, 0.312), 0.058, 0.060, 0.058, "main", segs=9, rings=5)
        body.tag = tag
        sh = V((0.092 * side, -0.155, 0.312))
        el = V((0.100 * side, -0.132, 0.178))
        ank = V((0.094 * side, -0.165, 0.026))
        body.sphere(sh, 0.046, 0.048, 0.046, "main", segs=8, rings=5)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, ank],
                [(leg_r * 1.12, leg_r * 1.08), (leg_r * 0.78, leg_r * 0.76), (leg_r * 0.62, leg_r * 0.60)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "paw" if k >= 3 else "main",
                cap_start="main",
                cap_end="paw",
            )
            catmull_tube(
                body,
                [V((0.094 * side, -0.155, 0.024)), V((0.096 * side, -0.188, 0.018)), V((0.096 * side, -0.228, 0.011))],
                [(0.032, 0.024), (0.036, 0.018), (0.016, 0.011)],
                segs=10,
                samples=2,
                pal_fn="paw",
                cap_start="paw",
                cap_end="paw",
            )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.084 * side, 0.188, 0.314), 0.066, 0.072, 0.066, "main", segs=9, rings=5)
        body.tag = tag
        hp = V((0.096 * side, 0.188, 0.314))
        kn = V((0.104 * side, 0.150, 0.198))
        hk = V((0.100 * side, 0.222, 0.104))
        ank = V((0.096 * side, 0.188, 0.026))
        body.sphere(hp, 0.054, 0.058, 0.054, "main", segs=8, rings=5)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, ank],
                [(leg_r * 1.24, leg_r * 1.20), (leg_r * 0.88, leg_r * 0.84), (leg_r * 0.68, leg_r * 0.66), (leg_r * 0.60, leg_r * 0.58)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "paw" if k >= 5 else "main",
                cap_start="main",
                cap_end="paw",
            )
            catmull_tube(
                body,
                [V((0.096 * side, 0.196, 0.024)), V((0.098 * side, 0.160, 0.018)), V((0.098 * side, 0.120, 0.011))],
                [(0.032, 0.024), (0.036, 0.018), (0.016, 0.011)],
                segs=10,
                samples=2,
                pal_fn="paw",
                cap_start="paw",
                cap_end="paw",
            )

    # --- 4. GORGEOUS wide 3D sweeping fountain fan of 6 generously coiled spiral burnt-orange tails ---
    body.tag = "tail"
    rump = V((0.0, 0.262, 0.326))
    with mat_slot(body, "matte"):
        body.sphere(rump, 0.078, 0.078, 0.072, "main", segs=10, rings=5)
        # Graceful fountain-arc S-curves: stalks curve UPWARD and OUTWARD smoothly right into the spiral coils!
        # (az_deg, reach_x, back_y, mid_z, coil_z, r_coil, r_pk, tilt_p)
        fan_specs = (
            (-76.0, 0.48, 0.20, 0.10, 0.26, 0.112, 0.078, -0.32),
            (-46.0, 0.46, 0.36, 0.20, 0.40, 0.122, 0.084, -0.20),
            (-16.0, 0.30, 0.48, 0.28, 0.52, 0.128, 0.088, -0.08),
            ( 16.0, 0.30, 0.48, 0.28, 0.52, 0.128, 0.088,  0.08),
            ( 46.0, 0.46, 0.36, 0.20, 0.40, 0.122, 0.084,  0.20),
            ( 76.0, 0.48, 0.20, 0.10, 0.26, 0.112, 0.078,  0.32),
        )
        for az_deg, reach_x, back_y, mid_z, coil_z, r_coil, r_pk, tilt_p in fan_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            rad_dir = V((sx, sy, 0.0)).normalized()
            lat_dir = V((sy, -sx, 0.0)).normalized()
            # Smooth tangent-matched fountain curve into spiral coil:
            # At ang_start = -0.15*pi, positive ang_sweep (+2.6*pi) sweeps UP (+v_sp) and INWARD (-u_sp) -> ZERO kink!
            u_sp = (rad_dir * 0.88 + lat_dir * tilt_p).normalized()
            v_sp = V((0.0, -0.18, 0.984)).normalized()
            coil_c = rump + V((sx * reach_x, sy * back_y, coil_z))
            p0 = rump + V((sx * 0.022, 0.0, 0.0))
            p1 = rump + V((sx * reach_x * 0.42, sy * back_y * 0.42, mid_z * 0.35))
            p2 = rump + V((sx * reach_x * 0.86, sy * back_y * 0.86, mid_z * 0.95))
            _smooth_spiral_tail(
                [p0, p1, p2],
                [(0.032, 0.032), (0.056, 0.054), (r_pk * 0.92, r_pk * 0.88)],
                coil_c,
                u_sp,
                v_sp,
                r_coil,
                r_coil * 0.14,
                -math.pi * 0.15,
                2.55 * math.pi,
                r_pk,
                r_pk * 0.94,
                0.017,
                lambda idx, _i: "tail_hi" if idx >= 20 else ("tail_o" if idx >= 2 else "bang"),
                "bang",
                "tail_hi",
                segs=11,
                n_coil_steps=16,
                samples=2,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, 0.312)),
        ("Body", "Root", (0.0, 0.02, 0.312), (0.0, -0.18, 0.348)),
        ("Head", "Body", (0.0, -0.18, 0.348), (0.0, hy, hz + head_r[2])),
        ("Tail", "Body", (0.0, 0.262, 0.326), (0.0, 0.62, 0.68)),
        ("Arm.L", "Root", (0.092, -0.155, 0.312), (0.094, -0.165, 0.02)),
        ("Arm.R", "Root", (-0.092, -0.155, 0.312), (-0.094, -0.165, 0.02)),
        ("Leg.L", "Root", (0.096, 0.188, 0.314), (0.096, 0.188, 0.02)),
        ("Leg.R", "Root", (-0.096, 0.188, 0.314), (-0.096, 0.188, 0.02)),
    ]
    render_spec = dict(spec, target_z=0.46, ortho_scale=1.84)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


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


def _wing_bay_slab(
    part: core.Part,
    curve_a: list[Vector],
    curve_b: list[Vector],
    arch_lift: float,
    thick: float,
    pal_front: str,
    pal_back: str,
    nu: int = 5,
):
    """Closed watertight scalloped wing-membrane bay interpolated strictly between two spar curves.

    All boundary points sit on `curve_a` and `curve_b` (with `arch_lift` vanishing at `u in {0, 1}`),
    so keeping `thick * 0.5` well below the bounding spar radius guarantees zero spar clipping.
    """
    m = len(curve_a)
    assert len(curve_b) == m and m >= 2
    col_top = (curve_a[0] - curve_b[0]).length < 1e-4
    col_bot = (curve_a[-1] - curve_b[-1]).length < 1e-4

    top_mid = 0.5 * (curve_a[0] + curve_b[0])
    bot_mid = 0.5 * (curve_a[-1] + curve_b[-1])
    up_dir = top_mid - bot_mid
    up_dir = up_dir.normalized() if up_dir.length > 1e-5 else V((0.0, 0.0, 1.0))

    grid = []
    for i in range(m):
        s = i / (m - 1)
        row = []
        for j in range(nu + 1):
            u = j / nu
            p = curve_a[i].lerp(curve_b[i], u)
            if arch_lift != 0.0:
                arch = 4.0 * u * (1.0 - u)
                p = p + up_dir * (arch_lift * (s ** 1.6) * arch)
            row.append(p)
        grid.append(row)

    # Consistent front (-Y) normal averaged across interior quads
    avg_n = V((0.0, 0.0, 0.0))
    for i in range(m - 1):
        for j in range(nu):
            fn = (grid[i + 1][j] - grid[i][j]).cross(grid[i][j + 1] - grid[i][j])
            if fn.y > 0:
                fn = -fn
            avg_n += fn
    avg_n = avg_n.normalized() if avg_n.length > 1e-6 else V((0.0, -1.0, 0.0))
    if avg_n.y > 0:
        avg_n = -avg_n
    off = avg_n * (thick * 0.5)

    # Build vertex grid, collapsing apex/tip row to a single shared vertex to prevent zero-area tris
    top_v: list[list[int]] = []
    bot_v: list[list[int]] = []
    top_p: list[list[Vector]] = []
    bot_p: list[list[Vector]] = []
    for i in range(m):
        if (i == 0 and col_top) or (i == m - 1 and col_bot):
            pt = grid[i][0]
            pf, pb = pt + off, pt - off
            vf, vb = part.vert(pf), part.vert(pb)
            top_v.append([vf] * (nu + 1))
            bot_v.append([vb] * (nu + 1))
            top_p.append([pf] * (nu + 1))
            bot_p.append([pb] * (nu + 1))
        else:
            tv, bv, tp, bp = [], [], [], []
            for j in range(nu + 1):
                pf, pb = grid[i][j] + off, grid[i][j] - off
                tv.append(part.vert(pf))
                bv.append(part.vert(pb))
                tp.append(pf)
                bp.append(pb)
            top_v.append(tv)
            bot_v.append(bv)
            top_p.append(tp)
            bot_p.append(bp)

    for i in range(m - 1):
        for j in range(nu):
            if i == 0 and col_top:
                _tri_oriented(part, top_v[0][0], top_v[1][j], top_v[1][j + 1], top_p[0][0], top_p[1][j], top_p[1][j + 1], avg_n, pal_front)
                _tri_oriented(part, bot_v[0][0], bot_v[1][j + 1], bot_v[1][j], bot_p[0][0], bot_p[1][j + 1], bot_p[1][j], -avg_n, pal_back)
            elif i == m - 2 and col_bot:
                _tri_oriented(part, top_v[i][j], top_v[m - 1][0], top_v[i][j + 1], top_p[i][j], top_p[m - 1][0], top_p[i][j + 1], avg_n, pal_front)
                _tri_oriented(part, bot_v[i][j + 1], bot_v[m - 1][0], bot_v[i][j], bot_p[i][j + 1], bot_p[m - 1][0], bot_p[i][j], -avg_n, pal_back)
            else:
                _quad_oriented(part, top_v[i][j], top_v[i + 1][j], top_v[i + 1][j + 1], top_v[i][j + 1], top_p[i][j], top_p[i + 1][j], top_p[i + 1][j + 1], avg_n, pal_front)
                _quad_oriented(part, bot_v[i][j + 1], bot_v[i + 1][j + 1], bot_v[i + 1][j], bot_v[i][j], bot_p[i][j + 1], bot_p[i + 1][j + 1], bot_p[i + 1][j], -avg_n, pal_back)

    # Seal perimeter edges (all quads, watertight manifold)
    if not col_top:
        out_t = (top_mid - bot_mid).normalized()
        for j in range(nu):
            _quad_oriented(part, top_v[0][j], top_v[0][j + 1], bot_v[0][j + 1], bot_v[0][j], top_p[0][j], top_p[0][j + 1], bot_p[0][j + 1], out_t, pal_back)
    if not col_bot:
        out_b = (bot_mid - top_mid).normalized()
        for j in range(nu):
            _quad_oriented(part, top_v[-1][j + 1], top_v[-1][j], bot_v[-1][j], bot_v[-1][j + 1], top_p[-1][j + 1], top_p[-1][j], bot_p[-1][j], out_b, pal_back)
    for i in range(m - 1):
        out_l = (grid[i][0] - grid[i][1] + grid[i + 1][0] - grid[i + 1][1])
        out_l = out_l.normalized() if out_l.length > 1e-6 else V((-1.0, 0.0, 0.0))
        _quad_oriented(part, top_v[i + 1][0], top_v[i][0], bot_v[i][0], bot_v[i + 1][0], top_p[i + 1][0], top_p[i][0], bot_p[i][0], out_l, pal_back)
        out_r = (grid[i][nu] - grid[i][nu - 1] + grid[i + 1][nu] - grid[i + 1][nu - 1])
        out_r = out_r.normalized() if out_r.length > 1e-6 else V((1.0, 0.0, 0.0))
        _quad_oriented(part, top_v[i][nu], top_v[i + 1][nu], bot_v[i + 1][nu], bot_v[i][nu], top_p[i][nu], top_p[i + 1][nu], bot_p[i + 1][nu], out_r, pal_back)


def build_zubat(spec: dict):
    # Sleek high-detail jewel-faceted Gen-1 Zubat: compact faceted teardrop indigo-blue body,
    # tall cupped pointed bat ears with rich deep-purple inner linings deeply seated on the head,
    # twin tiny crisp ivory fangs cleanly below Joe's chin, graceful arched dark-blue bat wings
    # with proud 8-sided wing-bone spars and vibrant purple inner membranes (zero clipping),
    # and twin sleek curving blue tail-streamer ribbons sweeping cleanly downward.
    head_c = (0.0, -0.036, 0.522)
    head_r = (0.170, 0.158, 0.170)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bat_mid": "#4c6fc8",
            "bat_hi": "#6e90ea",
            "bat_dk": "#304d9c",
            "ear_in": "#9b48a4",
            "wing_mem": "#8c3d9b",
            "wing_dk": "#662678",
            "fang": "#f5f7ff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="bat_mid",
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=18,
        sculpt_rings=11,
        sculpt_protrude=0.010,
    )
    body.tag = "body"
    zub_sec = core.Sec(
        [
            (0.240, 0.024, 0.080, 0.076, 0.078),
            (0.285, 0.016, 0.124, 0.116, 0.118),
            (0.340, 0.008, 0.154, 0.144, 0.144),
            (0.400, -0.004, 0.166, 0.152, 0.154),
            (0.460, -0.010, 0.158, 0.128, 0.148),
            (0.522, -0.014, 0.134, 0.096, 0.130),
            (0.582, -0.014, 0.094, 0.072, 0.094),
        ],
        pf=0.96,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, zub_sec, 22, lambda _k, _i: "bat_mid", 0.412, 0.184, 0.185, pal_bot="bat_dk", pal_top="bat_mid")

        # Tall sleek cupped pointed bat ears deeply seated in skull with crisp deep-purple inner linings
        body.tag = "head"
        z_ear_pts = [
            ((0.082, -0.010, 0.592), 0.074, 0.040, 0.0),
            ((0.116, -0.008, 0.665), 0.088, 0.038, 0.36),
            ((0.156, -0.002, 0.745), 0.084, 0.032, 0.44),
            ((0.196, 0.006, 0.822), 0.064, 0.025, 0.38),
            ((0.230, 0.014, 0.884), 0.036, 0.016, 0.22),
            ((0.252, 0.020, 0.922), 0.010, 0.008, 0.0),
        ]
        _puff_ear(body, z_ear_pts, ear_segs=24, front_hw=3, in_rows=(1, 2, 3, 4), pal_out="bat_mid", pal_in="ear_in")

    # Twin tiny crisp ivory fangs cleanly below Joe's chin (deeply rooted, zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.048 * side, -0.144, 0.404), (0.043 * side, -0.160, 0.370), 0.011, "fang", segs=6, r_tip=0.002)

    # Graceful arched dark-blue bat wings with proud 8-sided wing-bone spars and vibrant purple membranes
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.130 * side, 0.018, 0.456), 0.048, 0.046, 0.048, "bat_mid", segs=10, rings=5)
        body.tag = tag
        v_sh = V((0.130 * side, 0.018, 0.456))
        v_el = V((0.255 * side, -0.012, 0.576))
        v_wr = V((0.432 * side, 0.010, 0.806))
        v_mt = V((0.642 * side, 0.036, 0.892))
        v_tp = V((0.855 * side, 0.024, 0.922))
        v_f1m = V((0.618 * side, 0.044, 0.612))
        v_f1 = V((0.718 * side, 0.026, 0.378))
        v_f2m = V((0.454 * side, 0.038, 0.548))
        v_f2 = V((0.432 * side, 0.022, 0.320))
        v_bi = V((0.118 * side, 0.022, 0.296))
        v_bim = V((0.200 * side, 0.016, 0.425))

        with mat_slot(body, "matte"):
            # Proud 8-sided leading arm & outer wing spar
            catmull_tube(
                body,
                [v_sh, v_el, v_wr, v_mt, v_tp],
                [(0.030, 0.030), (0.025, 0.025), (0.023, 0.023), (0.018, 0.018), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_hi",
            )
            # Proud 8-sided finger & inner bracing spars
            c_f1 = catmull_tube(
                body,
                [v_wr, v_f1m, v_f1],
                [(0.020, 0.020), (0.015, 0.015), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]
            c_f2 = catmull_tube(
                body,
                [v_wr, v_f2m, v_f2],
                [(0.020, 0.020), (0.015, 0.015), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]
            c_in = catmull_tube(
                body,
                [v_el, v_bim, v_bi],
                [(0.018, 0.018), (0.014, 0.014), (0.011, 0.011)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]

            # Sleek matched joint & tip caps
            for p_j, rad_j in ((v_el, 0.025), (v_wr, 0.023), (v_tp, 0.012), (v_f1, 0.012), (v_f2, 0.012)):
                body.sphere(p_j, rad_j, rad_j, rad_j, "bat_hi" if rad_j > 0.018 else "bat_mid", segs=8, rings=5)

            # Equal-length spar curves for clean grid-ruled membrane bays (thick=0.007 => half=0.0035m << 0.011m spar apothem)
            c_outer = core.catmull([v_wr, v_mt, v_tp], samples=3)
            c_body = core.catmull([v_sh, v_bi], samples=6)

            _wing_bay_slab(body, c_outer, c_f1, arch_lift=0.086, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_f1, c_f2, arch_lift=0.068, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_in, c_f2, arch_lift=0.052, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_body, c_in, arch_lift=0.0, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=4)

    # Twin sleek curving blue tail-streamer ribbons sweeping cleanly downward
    body.tag = "tail"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            tail_pts = [
                V((0.038 * side, 0.028, 0.258)),
                V((0.054 * side, 0.044, 0.185)),
                V((0.058 * side, 0.052, 0.108)),
                V((0.078 * side, 0.046, 0.045)),
                V((0.114 * side, 0.032, 0.012)),
            ]
            catmull_tube(
                body,
                tail_pts,
                [(0.024, 0.015), (0.017, 0.011), (0.012, 0.008), (0.007, 0.005), (0.003, 0.003)],
                segs=10,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_dk",
            )
            body.sphere(tail_pts[-1], 0.0035, 0.0035, 0.0035, "bat_dk", segs=6, rings=4)

    bones = mk_bones(
        hip_z=0.32,
        top_z=0.52,
        head=(0.0, -0.04, 0.82),
        arm_l=((0.130, 0.018, 0.456), (0.855, 0.024, 0.922)),
        leg_x=0.08,
        tail=((0.0, 0.036, 0.258), (0.0, 0.052, 0.020)),
    )
    render_spec = dict(spec, target_z=0.47, ortho_scale=1.92)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.20)


def build_golbat(spec: dict):
    # High-detail jewel-faceted Gen-1 Golbat (28-seg closed pole loft):
    # clean flush Joe face on upper dome cleanly above a HUGE wide gaping dark-crimson crescent maw
    # (deep pitch-dark inner throat recess so body blue never shows through, sculpted crescent lip rim,
    # 4 gleaming sharp curved white fangs cleanly below Joe's face), tall sharp purple-lined bat ears,
    # wide dramatic swept indigo bat wings with vibrant purple inner membranes & proud 8-sided spars,
    # and sturdy splayed 2-clawed blue bat feet grounded at Z=0.
    flush_c = (0.0, -0.020, 0.638)
    flush_r = (0.204, 0.188, 0.164)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bat_mid": "#4c70cc",
            "bat_hi": "#6e92ec",
            "bat_dk": "#314fa2",
            "maw": "#280511",
            "maw_rim": "#4a0e20",
            "maw_floor": "#5e1227",
            "fang": "#f8f6f0",
            "ear_in": "#9b48a4",
            "wing_mem": "#8c3d9b",
            "wing_dk": "#662678",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=(flush_r[0] + 0.004, flush_r[1] + 0.004, flush_r[2] + 0.004),
        flush_scale=(0.80, 0.76),
        flush_tag="body",
        flush_protrude=0.016,
    )
    body.tag = "body"
    gol_sec = core.Sec(
        [
            (0.100, 0.026, 0.162, 0.148, 0.146),
            (0.148, 0.014, 0.242, 0.218, 0.204),
            (0.215, 0.008, 0.282, 0.242, 0.226),
            (0.290, 0.004, 0.294, 0.248, 0.234),
            (0.365, 0.000, 0.284, 0.238, 0.228),
            (0.435, -0.006, 0.260, 0.216, 0.214),
            (0.482, -0.012, 0.238, 0.198, 0.200),
            (0.545, -0.016, 0.220, 0.184, 0.188),
            (0.630, -0.020, 0.202, 0.184, 0.176),
            (0.708, -0.018, 0.168, 0.152, 0.154),
            (0.768, -0.010, 0.112, 0.104, 0.104),
        ],
        pf=0.96,
        pb=1.02,
    )
    segs_g = 28
    # Half-widths (in vertex steps from front center idx=0) sculpting a wide, deep, seamless crescent cavern:
    # k=1 (z=0.148) is the front lower lip; k=6 (z=0.482) is the front upper lip; k=2..5 are the deep throat!
    maw_hw = {2: 5, 3: 5, 4: 5, 5: 5}

    def _vdist(i: int) -> int:
        return min(i, segs_g - i)

    gol_rings = []
    for k, z in enumerate(gol_sec.z):
        ring = gol_sec.ring(z, segs_g)
        if k in maw_hw:
            hw = maw_hw[k]
            for i in range(segs_g):
                d = _vdist(i)
                if d <= hw - 1:
                    # Deep dark inner throat wall (strictly in front of hip joints y>=+0.045 so zero blue ever pokes through!)
                    ring[i].y = 0.008 - 0.014 * (d / max(1, hw - 1)) ** 2
                elif d == hw:
                    # Steep inner cheek bevel transitioning cleanly to outer cheek
                    ring[i].y = -0.102
                elif d == hw + 1:
                    ring[i].y -= 0.008
        elif k == 1:
            # Lower lip U-curve dropping smoothly at center
            for i in range(segs_g):
                d = _vdist(i)
                if d <= 5:
                    f = 1.0 - (d / 5.5) ** 2
                    ring[i].z -= 0.016 * f
                    ring[i].y -= 0.010 * f
        elif k == 6:
            # Upper lip grin arch curving gently upward at center (staying cleanly below face bottom 0.542)
            for i in range(segs_g):
                d = _vdist(i)
                if d <= 5:
                    f = 1.0 - (d / 5.5) ** 2
                    ring[i].z += 0.014 * f
                    ring[i].y -= 0.008 * f
        gol_rings.append(ring)

    def gpal(k, i):
        # Quad k connects ring k to ring k+1; quad i connects vertex i to (i+1)%segs_g
        qd = min(_vdist(i), _vdist((i + 1) % segs_g))
        if k in (2, 3, 4) and qd <= 4:
            return "maw"
        if k == 1 and qd <= 4:
            return "maw_floor" if qd <= 3 else "maw_rim"
        if k == 5 and qd <= 4:
            return "maw" if qd <= 3 else "maw_rim"
        if k in (1, 2, 3, 4, 5) and qd == 5:
            return "maw_rim"
        return "bat_mid"

    with mat_slot(body, "matte"):
        vr_g = body.loft(gol_rings, gpal, closed=True)
        body.fan(vr_g[0], V((0.0, 0.028, 0.074)), "bat_dk", closed=True, flip=True)
        body.fan(vr_g[-1], V((0.0, -0.006, 0.802)), "bat_mid", closed=True, flip=False)

        # Crisp continuous lip rim seated directly along the sculpted mouth boundary (ZERO gap, ZERO floating bar!)
        lip_loop = [
            gol_rings[6][23],
            gol_rings[6][25],
            gol_rings[6][0],
            gol_rings[6][3],
            gol_rings[6][5],
            gol_rings[4][6],
            gol_rings[2][6],
            gol_rings[1][5],
            gol_rings[1][3],
            gol_rings[1][0],
            gol_rings[1][25],
            gol_rings[1][23],
            gol_rings[2][22],
            gol_rings[4][22],
        ]
        # Closed smooth lip bead hugging the exact loft boundary
        catmull_tube(
            body,
            lip_loop + [lip_loop[0]],
            [(0.020, 0.018)] * (len(lip_loop) + 1),
            segs=8,
            samples=2,
            pal_fn="bat_mid",
            cap_start="bat_mid",
            cap_end="bat_mid",
        )
        # Subtle curved dark-crimson tongue cushion tucked inside lower floor of cavern
        body.sphere((0.0, -0.065, 0.168), 0.118, 0.082, 0.028, "maw_floor", segs=14, rings=6)

    # 4 gleaming sharp curved ivory fangs cleanly anchored in wide crescent jaw corners (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.152 * side, -0.172, 0.474)),
                    V((0.148 * side, -0.194, 0.405)),
                    V((0.136 * side, -0.200, 0.332)),
                ],
                [(0.023, 0.021), (0.014, 0.013), (0.0025, 0.0025)],
                segs=8,
                samples=2,
                pal_fn="fang",
                cap_start="fang",
                cap_end="fang",
            )
            body.sphere((0.136 * side, -0.200, 0.332), 0.003, 0.003, 0.003, "fang", segs=6, rings=4)
            catmull_tube(
                body,
                [
                    V((0.144 * side, -0.184, 0.148)),
                    V((0.138 * side, -0.200, 0.212)),
                    V((0.126 * side, -0.202, 0.276)),
                ],
                [(0.022, 0.020), (0.013, 0.012), (0.0025, 0.0025)],
                segs=8,
                samples=2,
                pal_fn="fang",
                cap_start="fang",
                cap_end="fang",
            )
            body.sphere((0.126 * side, -0.202, 0.276), 0.003, 0.003, 0.003, "fang", segs=6, rings=4)

    # Tall sharp purple-lined cupped bat ears deeply seated in skull
    body.tag = "body"
    g_ear_pts = [
        ((0.098, 0.002, 0.675), 0.084, 0.044, 0.0),
        ((0.142, 0.006, 0.758), 0.088, 0.040, 0.36),
        ((0.188, 0.012, 0.842), 0.074, 0.034, 0.40),
        ((0.232, 0.020, 0.916), 0.044, 0.020, 0.26),
        ((0.266, 0.026, 0.968), 0.012, 0.009, 0.0),
    ]
    with mat_slot(body, "matte"):
        _puff_ear(body, g_ear_pts, ear_segs=24, front_hw=3, in_rows=(1, 2, 3), pal_out="bat_mid", pal_in="ear_in")

    # Wide dramatic swept indigo bat wings with vibrant purple inner membranes & proud 8-sided spars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.218 * side, 0.026, 0.476), 0.068, 0.064, 0.066, "bat_mid", segs=10, rings=5)
        body.tag = tag
        v_sh = V((0.218 * side, 0.026, 0.476))
        v_el = V((0.415 * side, -0.006, 0.608))
        v_wr = V((0.615 * side, 0.020, 0.885))
        v_mt = V((0.895 * side, 0.058, 1.028))
        v_tp = V((1.155 * side, 0.032, 1.068))
        v_f1m = V((0.835 * side, 0.064, 0.688))
        v_f1 = V((0.975 * side, 0.032, 0.422))
        v_f2m = V((0.635 * side, 0.052, 0.592))
        v_f2 = V((0.618 * side, 0.024, 0.308))
        v_bi = V((0.212 * side, 0.032, 0.270))
        v_bim = V((0.345 * side, 0.020, 0.435))

        with mat_slot(body, "matte"):
            # Proud 8-sided leading arm & outer wing spar
            catmull_tube(
                body,
                [v_sh, v_el, v_wr, v_mt, v_tp],
                [(0.036, 0.036), (0.031, 0.031), (0.028, 0.028), (0.021, 0.021), (0.013, 0.013)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_hi",
            )
            # Proud 8-sided finger & inner bracing spars
            c_f1 = catmull_tube(
                body,
                [v_wr, v_f1m, v_f1],
                [(0.024, 0.024), (0.018, 0.018), (0.013, 0.013)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]
            c_f2 = catmull_tube(
                body,
                [v_wr, v_f2m, v_f2],
                [(0.024, 0.024), (0.018, 0.018), (0.013, 0.013)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]
            c_in = catmull_tube(
                body,
                [v_el, v_bim, v_bi],
                [(0.021, 0.021), (0.016, 0.016), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_mid",
            )[0]

            # Clean matched joint & tip caps + crisp wrist thumb-spur
            for p_j, rad_j in ((v_el, 0.031), (v_wr, 0.028), (v_tp, 0.013), (v_f1, 0.013), (v_f2, 0.013)):
                body.sphere(p_j, rad_j, rad_j, rad_j, "bat_hi" if rad_j > 0.02 else "bat_mid", segs=8, rings=5)
            body.cone(v_wr + V((0.0, -0.008, 0.010)), v_wr + V((0.028 * side, -0.024, 0.088)), 0.017, "bat_hi", segs=6, r_tip=0.003)

            # Equal-length spar curves for clean grid-ruled scalloped membrane bays (thick=0.007 => half=0.0035m << 0.012m spar apothem)
            c_outer = core.catmull([v_wr, v_mt, v_tp], samples=3)
            c_body = core.catmull([v_sh, v_bi], samples=6)

            _wing_bay_slab(body, c_outer, c_f1, arch_lift=0.096, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_f1, c_f2, arch_lift=0.078, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_in, c_f2, arch_lift=0.060, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=5)
            _wing_bay_slab(body, c_body, c_in, arch_lift=0.0, thick=0.007, pal_front="wing_mem", pal_back="wing_dk", nu=4)

    # Sturdy splayed 2-clawed blue bat feet grounded cleanly at Z=0 (hips seated strictly behind throat wall!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.132 * side, 0.072, 0.148), 0.052, 0.052, 0.052, "bat_mid", segs=9, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            hip_b = V((0.132 * side, 0.072, 0.148))
            knee_b = V((0.162 * side, 0.012, 0.092))
            ank_b = V((0.172 * side, -0.032, 0.030))
            catmull_tube(
                body,
                [hip_b, knee_b, ank_b],
                [(0.046, 0.046), (0.038, 0.038), (0.034, 0.036)],
                segs=8,
                samples=2,
                pal_fn="bat_mid",
                cap_start="bat_mid",
                cap_end="bat_dk",
            )
            body.sphere(ank_b, 0.036, 0.040, 0.026, "bat_mid", segs=8, rings=5)
            # 2 sturdy splayed blue bat toes with crisp ivory claws
            for dx in (-0.032, 0.032):
                t_mid = ank_b + V((dx * 0.85, -0.062, -0.005))
                t_tip = ank_b + V((dx * 1.40, -0.112, -0.012))
                catmull_tube(
                    body,
                    [ank_b + V((dx * 0.25, -0.012, -0.002)), t_mid, t_tip],
                    [(0.022, 0.020), (0.018, 0.016), (0.014, 0.013)],
                    segs=7,
                    samples=2,
                    pal_fn="bat_mid",
                    cap_start="bat_mid",
                    cap_end="bat_dk",
                )
                body.sphere(t_tip, 0.014, 0.014, 0.012, "bat_dk", segs=6, rings=4)
                body.cone(
                    t_tip,
                    t_tip + V((dx * 0.40, -0.048, -0.012)),
                    0.012,
                    "fang",
                    segs=6,
                    r_tip=0.002,
                )

    bones = [
        (
            (nm, par, (0.132, 0.072, 0.148), (0.172, -0.032, 0.030))
            if nm == "Leg.L"
            else (nm, par, (-0.132, 0.072, 0.148), (-0.172, -0.032, 0.030))
            if nm == "Leg.R"
            else (nm, par, h, t)
        )
        for nm, par, h, t in mk_bones(
            hip_z=0.22,
            top_z=0.60,
            head=(0.0, -0.020, 0.88),
            arm_l=((0.218, 0.026, 0.476), (1.155, 0.032, 1.068)),
            leg_x=0.140,
            tail=((0.0, 0.20, 0.23), (0.0, 0.30, 0.19)),
        )
    ]
    render_spec = dict(spec, target_z=0.52, ortho_scale=2.48)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.12)


def build_gloom(spec: dict):
    # Plump faceted deep-indigo radish-bulb body (matching v45 vileplumejoe) with lively waving arms & grounded oval feet,
    # signature gleaming amber honey-drool drop cleanly below Joe's chin (ZERO face clipping),
    # clean dark-indigo calyx collar, 4 thick drooping undulating dark-rust spotted Rafflesia petals,
    # and a lush bulbous dark-mahogany 4-lobed closed rafflesia bud with flush cream spots.
    flush_c = (0.0, -0.012, 0.314)
    flush_r = (0.292, 0.266, 0.224)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "spot": "#f7e8c0",
            "spot_rim": "#dcc596",
            "leaf_dk": "#5c170b",
            "petal": "#a6341c",
            "petal_hi": "#cc4b28",
            "petal_rim": "#822312",
            "bud": "#782115",
            "bud_dk": "#47100a",
            "bud_hi": "#9b301f",
            "pistil": "#c86e1c",
            "pistil_hi": "#e28d2c",
            "pistil_dk": "#7f380b",
            "drool": "#f4b434",
            "drool_hi": "#ffda68",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.014,
    )

    # 1) Plump deep-indigo/navy radish-bulb body (28-seg smooth watertight loft matching vileplumejoe)
    body.tag = "body"
    gloom_sec = core.Sec(
        [
            (0.088, 0.008, 0.178, 0.165, 0.172),
            (0.142, 0.006, 0.252, 0.232, 0.238),
            (0.218, -0.002, 0.290, 0.262, 0.268),
            (0.305, -0.010, 0.294, 0.266, 0.270),
            (0.388, -0.008, 0.272, 0.248, 0.252),
            (0.456, -0.002, 0.228, 0.212, 0.216),
            (0.512, 0.002, 0.178, 0.168, 0.170),
            (0.554, 0.002, 0.134, 0.130, 0.132),
        ],
        pf=0.98,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, gloom_sec, 28, lambda _k, _i: "main", 0.320, 0.248, 0.248)

    # 2) Signature gleaming amber honey-drool drop cleanly below Joe's chin (strictly centered at X=0)
    with mat_slot(body, "gloss"):
        drool_pts = [
            V((0.0, -0.194, 0.190)),
            V((0.0, -0.236, 0.178)),
            V((0.0, -0.246, 0.158)),
            V((0.0, -0.246, 0.136)),
        ]
        catmull_tube(
            body,
            drool_pts,
            [(0.007, 0.007), (0.008, 0.008), (0.013, 0.012), (0.023, 0.020)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "drool_hi" if k >= 4 else "drool",
            cap_start="drool",
            cap_end="drool_hi",
        )
        body.sphere((0.0, -0.246, 0.126), 0.027, 0.023, 0.032, "drool_hi", segs=12, rings=6)

    # 3) Clean navy sepal cup + 4 thick drooping undulating dark-rust spotted petals +
    #    lush bulbous dark-mahogany 4-lobed closed rafflesia bud
    body.tag = "head"
    tilt_rad = math.radians(3.0)
    ct, st = math.cos(tilt_rad), math.sin(tilt_rad)
    pivot_z = 0.560

    def _gtilt(p: Vector) -> Vector:
        dz = p.z - pivot_z
        return V((p.x, p.y * ct - dz * st, pivot_z + p.y * st + dz * ct))

    def _gloom_petal_pt(ang: float, u: float, a_ring: float) -> Vector:
        """Surface point on thick fleshy drooping undulating Rafflesia petal at u in [0..1]."""
        ca, sa = math.cos(ang), math.sin(ang)
        tx, ty = -sa, ca
        rad = 0.105 + 0.495 * u
        # Rises from calyx, arches warmly outward, droops in a lush S-wave, and lips softly at the rounded tip
        lip_curl = 0.024 * ((max(0.0, u - 0.78) / 0.22) ** 1.35)
        z_arc = 0.556 + 0.088 * math.sin(math.pi * (u ** 0.58)) - 0.172 * (u ** 1.55) + lip_curl
        # Broad fleshy rounded petal silhouette (never a thin stiff spike)
        w_prof = math.sin(math.pi * (0.14 + 0.80 * (u ** 0.58)))
        hw = (0.108 + 0.168 * w_prof) * max(0.24, math.sqrt(max(0.0, 1.0 - (u ** 4.4) * 0.88)))
        ht = (0.050 + 0.042 * math.sin(math.pi * (0.16 + 0.80 * u))) * max(0.26, 1.0 - (u ** 3.2) * 0.72)
        cw, sw = math.cos(a_ring), math.sin(a_ring)
        dz_local = ht * (sw * (1.12 if sw > 0 else 0.78))
        cup_wave = 0.020 * (cw * cw) * math.sin(math.pi * u) + 0.012 * math.sin(math.pi * 2.0 * u) * (cw * cw)
        return _gtilt(V((ca * rad + tx * (hw * cw), sa * rad + ty * (hw * cw), z_arc + dz_local + cup_wave)))

    def _gloom_flush_spot(ang: float, u: float, lat_frac: float, radius: float):
        """Crisp flush pale-cream circular spot embedded cleanly on thick drooping petal."""
        a_center = math.pi * 0.5 + lat_frac * 0.78
        p_surf = _gloom_petal_pt(ang, u, a_center)
        pu = (_gloom_petal_pt(ang, min(0.99, u + 0.02), a_center) - _gloom_petal_pt(ang, max(0.0, u - 0.02), a_center)).normalized()
        pv = (_gloom_petal_pt(ang, u, a_center + 0.06) - _gloom_petal_pt(ang, u, a_center - 0.06)).normalized()
        nrm = pu.cross(pv).normalized()
        if nrm.z < 0:
            nrm = -nrm
        tv = nrm.cross(pu).normalized()
        tu = tv.cross(nrm).normalized()
        n_s = 10
        base_r, mid_r, top_r = [], [], []
        for i in range(n_s):
            th = 2.0 * math.pi * i / n_s
            ox = tu * (radius * math.cos(th)) + tv * (radius * math.sin(th))
            base_r.append(p_surf - nrm * 0.016 + ox * 1.02)
            mid_r.append(p_surf + nrm * 0.002 + ox * 0.96)
            top_r.append(p_surf + nrm * 0.004 + ox * 0.78)
        body.loft(
            [base_r, mid_r, top_r],
            lambda k, _i: "spot_rim" if k == 0 else "spot",
            closed=True,
            cap_start="spot_rim",
            cap_end="spot",
        )

    with mat_slot(body, "matte"):
        # Clean deeply seated dark-navy sepal cup + 3 subtle tucked side/back sepals (front forehead completely smooth)
        body.sphere((0.0, 0.002, 0.506), 0.195, 0.192, 0.062, "dark", segs=18, rings=6)
        for ang_deg in (0.0, 90.0, 180.0):
            ang_s = math.radians(ang_deg)
            cs_a, ss_a = math.cos(ang_s), math.sin(ang_s)
            s_path = [
                V((cs_a * 0.11, ss_a * 0.11, 0.500)),
                V((cs_a * 0.21, ss_a * 0.21, 0.512)),
                V((cs_a * 0.30, ss_a * 0.30, 0.476)),
            ]
            leaf_tube(
                body,
                s_path,
                [0.084, 0.102, 0.022],
                [0.026, 0.022, 0.009],
                "dark",
                "main",
                trough=-0.006,
                hint=(0.0, 0.0, 1.0),
                segs=8,
                samples=2,
            )

        # Seamless dark-mahogany calyx collar sealing flower cleanly onto the navy crown (base_out == 0.000m)
        calyx_rings = [
            [_gtilt(V((r * math.cos(2.0 * math.pi * i / 24), r * math.sin(2.0 * math.pi * i / 24), z))) for i in range(24)]
            for z, r in ((0.495, 0.178), (0.538, 0.238), (0.582, 0.254), (0.618, 0.218))
        ]
        body.loft(
            calyx_rings,
            lambda k, _i: "bud_dk" if k == 0 else ("petal_rim" if k == 1 else "petal"),
            closed=True,
            cap_start="bud_dk",
            cap_end="petal",
        )

        # 4 thick drooping undulating dark-rust Rafflesia petals with flush cream spots
        petal_angles = (42.0, 138.0, 222.0, 318.0)
        us_p = (0.0, 0.14, 0.28, 0.44, 0.60, 0.74, 0.86, 0.94, 0.985)
        n_pr = 18
        for k_p, ang_deg in enumerate(petal_angles):
            ang_l = math.radians(ang_deg)
            p_rings = [[_gloom_petal_pt(ang_l, u, 2.0 * math.pi * j / n_pr) for j in range(n_pr)] for u in us_p]

            def _gpal(k: int, j: int) -> str:
                a = 2.0 * math.pi * (j + 0.5) / n_pr
                sa = math.sin(a)
                if k >= 7:
                    return "petal_rim" if sa >= -0.15 else "leaf_dk"
                if sa > 0.18:
                    return "petal_hi" if (k in (1, 2, 3, 4) and sa > 0.58) else "petal"
                return "leaf_dk"

            vr_p = body.loft(p_rings, _gpal, closed=True, cap_start="leaf_dk")
            body.fan(vr_p[-1], _gloom_petal_pt(ang_l, 1.0, 0.0), "petal_rim")

            # Symmetric flush pale-cream circular spots on each thick drooping petal
            sgn = 1.0 if k_p in (0, 3) else -1.0
            for u_s, lat_s, rad_s in (
                (0.38, -0.34 * sgn, 0.036),
                (0.46, 0.34 * sgn, 0.032),
                (0.68, -0.06 * sgn, 0.044),
            ):
                _gloom_flush_spot(ang_l, u_s, lat_s, rad_s)

        # Lush thick bulbous dark-mahogany 4-lobed closed rafflesia bud (inward-curving lobes)
        lobe_us = (0.0, 0.18, 0.38, 0.58, 0.76, 0.90, 0.98)
        n_lr = 14
        for k_b in range(4):
            ang_b = math.radians(45.0 + 90.0 * k_b)
            ca_b, sa_b = math.cos(ang_b), math.sin(ang_b)
            tx_b, ty_b = -sa_b, ca_b

            def _lobe_pt(u: float, a_ring: float, ca=ca_b, sa=sa_b, tx=tx_b, ty=ty_b) -> Vector:
                # Sweeps out from calyx then curves tightly inward at top to form a plump closed bud
                rad = 0.088 + 0.125 * math.sin(math.pi * (0.18 + 0.80 * u)) - 0.075 * (u ** 1.8)
                zc = 0.568 + 0.252 * math.sin(math.pi * 0.52 * u) + 0.030 * (u * (1.0 - u))
                hw = (0.095 + 0.078 * math.sin(math.pi * (0.18 + 0.78 * u))) * max(0.24, math.sqrt(max(0.0, 1.0 - (u ** 3.6) * 0.88)))
                ht = (0.066 + 0.044 * math.sin(math.pi * (0.20 + 0.75 * u))) * max(0.24, 1.0 - (u ** 3.0) * 0.76)
                cw, sw = math.cos(a_ring), math.sin(a_ring)
                # Local outward normal tilted along radial direction and upward as u approaches top
                tilt_r = 0.85 * math.cos(u * 1.15)
                tilt_z = 0.55 + 0.45 * math.sin(u * 1.25)
                r_off = rad + ht * sw * tilt_r
                z_off = zc + ht * sw * tilt_z
                return _gtilt(V((ca * r_off + tx * (hw * cw), sa * r_off + ty * (hw * cw), z_off)))

            l_rings = [[_lobe_pt(u, 2.0 * math.pi * j / n_lr) for j in range(n_lr)] for u in lobe_us]

            def _bpal(k: int, j: int) -> str:
                a = 2.0 * math.pi * (j + 0.5) / n_lr
                sa = math.sin(a)
                if k == 0 or sa < -0.25:
                    return "bud_dk"
                if sa > 0.45 and k in (2, 3, 4):
                    return "bud_hi"
                return "bud"

            vr_lobe = body.loft(l_rings, _bpal, closed=True, cap_start="bud_dk")
            body.fan(vr_lobe[-1], _lobe_pt(1.0, 0.0), "bud_hi")

            # Flush pale-cream spots embedded cleanly onto upper/outer dome of each closed mahogany lobe
            for u_s, lat_s, rad_s in ((0.44, -0.34, 0.032), (0.44, 0.34, 0.032), (0.68, 0.0, 0.034)):
                a_c = math.pi * 0.5 + lat_s * 0.76
                p_s = _lobe_pt(u_s, a_c)
                pu = (_lobe_pt(min(0.99, u_s + 0.03), a_c) - _lobe_pt(max(0.0, u_s - 0.03), a_c)).normalized()
                pv = (_lobe_pt(u_s, a_c + 0.08) - _lobe_pt(u_s, a_c - 0.08)).normalized()
                n_s_vec = pu.cross(pv).normalized()
                if n_s_vec.dot(V((ca_b, sa_b, 0.6))) < 0:
                    n_s_vec = -n_s_vec
                tv = n_s_vec.cross(pu).normalized()
                tu = tv.cross(n_s_vec).normalized()
                b_r = [p_s - n_s_vec * 0.014 + (tu * math.cos(2.0 * math.pi * i / 8) + tv * math.sin(2.0 * math.pi * i / 8)) * rad_s for i in range(8)]
                t_r = [p_s + n_s_vec * 0.003 + (tu * math.cos(2.0 * math.pi * i / 8) + tv * math.sin(2.0 * math.pi * i / 8)) * (rad_s * 0.80) for i in range(8)]
                body.loft([b_r, t_r], lambda kk, _i: "spot_rim" if kk == 0 else "spot", closed=True, cap_start="spot_rim", cap_end="spot")

        # Recessed warm burnt-ochre inner closed bud core nestled tightly inside the 4 mahogany lobes
        core_rings = [
            [_gtilt(V((r * math.cos(2.0 * math.pi * i / 14), r * math.sin(2.0 * math.pi * i / 14), z))) for i in range(14)]
            for z, r in ((0.615, 0.095), (0.675, 0.112), (0.735, 0.098), (0.772, 0.062), (0.788, 0.024))
        ]
        body.loft(
            core_rings,
            lambda k, _i: "pistil_dk" if k == 0 else ("pistil_hi" if k >= 3 else "pistil"),
            closed=True,
            cap_start="pistil_dk",
            cap_end="pistil_hi",
        )

    # 4) Lively waving stubby dark-indigo arms & grounded oval feet (matching vileplumejoe)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.252 * side, -0.020, 0.296), 0.080, 0.076, 0.074, "main", segs=12, rings=6)
        _puff_arm(body, side, tag, (0.250, -0.020, 0.296), (0.342, -0.074, 0.320), (0.405, -0.136, 0.352), 0.078, 0.062, "main", segs=12)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.146 * side, 0.0, 0.175), 0.092, 0.092, 0.084, "main", segs=12, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.146 * side, 0.0, 0.192), 0.076, 0.076),
                    ((0.146 * side, -0.028, 0.042), 0.066, 0.066),
                ],
                "main",
                segs=12,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
            _angled_oval_foot(body, side, tag, 0.148, -0.058, 0.094, 0.138, 0.058, 16.0, "main")

    bones = mk_bones(
        hip_z=0.175,
        top_z=0.45,
        head=(0.0, 0.0, 0.76),
        arm_l=((0.250, -0.020, 0.298), (0.412, -0.142, 0.362)),
        leg_x=0.148,
        tail=((0.0, 0.22, 0.20), (0.0, 0.30, 0.18)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_oddish(spec: dict):
    # Plump faceted midnight-indigo radish-bulb body (matching v45 vileplumejoe) with sturdy grounded navy feet,
    # topped by 5 lush broad gracefully curving emerald radish leaves with raised lighter-green midrib veins
    # and angled lateral leaf veins radiating dramatically out of a central emerald crown.
    flush_c = (0.0, -0.010, 0.306)
    flush_r = (0.288, 0.268, 0.244)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leaf_dk": "#287c35",
            "leaf_hi": "#5bd665",
            "leaf_rib": "#89f284",
            "stem": "#2c8438",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.015,
    )

    # 1) Plump midnight-indigo radish-bulb body (28-seg watertight loft matching vileplumejoe)
    body.tag = "body"
    oddish_sec = core.Sec(
        [
            (0.088, 0.008, 0.172, 0.160, 0.166),
            (0.142, 0.006, 0.246, 0.226, 0.232),
            (0.215, 0.000, 0.284, 0.258, 0.264),
            (0.300, -0.008, 0.288, 0.264, 0.268),
            (0.382, -0.006, 0.268, 0.246, 0.250),
            (0.448, -0.002, 0.224, 0.208, 0.212),
            (0.504, 0.002, 0.172, 0.162, 0.164),
            (0.546, 0.004, 0.120, 0.116, 0.118),
        ],
        pf=0.98,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, oddish_sec, 28, lambda _k, _i: "main", 0.316, 0.244, 0.244)

    # 2) Lush crown of 5 broad gracefully curving emerald radish leaves with raised lighter-green midrib veins
    body.tag = "head"
    crown = V((0.0, 0.004, 0.505))

    def _radish_leaf(pts_ctrl: list[Vector], widths: list[float], thicks: list[float], up_v: Vector):
        """Loft a broad, cupped 13-vertex faceted radish leaf with raised lighter-green midrib & lateral veins."""
        pts = core.catmull(pts_ctrl, samples=3)
        ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=3)
        ts = core.catmull([V((t, 0.0, 0.0)) for t in thicks], samples=3)
        m = len(pts)
        rings = []
        frames = []
        for i, p in enumerate(pts):
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            lat = up_v.cross(tan)
            if lat.length < 1e-4:
                lat = V((1.0, 0.0, 0.0)).cross(tan)
            lat.normalize()
            nrm = tan.cross(lat).normalized()
            if nrm.z < 0.0 and abs(nrm.z) > 0.35:
                nrm = -nrm
                lat = -lat
            frames.append((p, tan, lat, nrm))
            u_frac = i / max(1, m - 1)
            w = max(0.005, ws[i].x)
            h = max(0.005, ts[i].x)
            blade_fade = min(1.0, max(0.0, (u_frac - 0.14) / 0.18)) * min(1.0, max(0.0, (1.0 - u_frac) / 0.16))
            # Gentle cupped edge lift and organic blade ripple on the broad lamina
            cup = w * 0.16 * blade_fade
            rib_h = h * (0.95 + 0.58 * blade_fade)
            rib_w = max(0.004, w * (0.12 if blade_fade > 0.2 else 0.40))
            rings.append([
                p + lat * w + nrm * cup,
                p + lat * (w * 0.64) + nrm * (h * 0.54 + cup * 0.45),
                p + lat * (w * 0.26) + nrm * (h * 0.46),
                p + lat * rib_w + nrm * (h * 0.55),
                p + lat * (rib_w * 0.45) + nrm * rib_h,
                p - lat * (rib_w * 0.45) + nrm * rib_h,
                p - lat * rib_w + nrm * (h * 0.55),
                p - lat * (w * 0.26) + nrm * (h * 0.46),
                p - lat * (w * 0.64) + nrm * (h * 0.54 + cup * 0.45),
                p - lat * w + nrm * cup,
                p - lat * (w * 0.56) - nrm * (h * 0.58),
                p - nrm * (h * 0.96),
                p + lat * (w * 0.56) - nrm * (h * 0.58),
            ])

        def _lpal(k: int, idx: int) -> str:
            u_k = k / max(1, m - 2)
            if u_k < 0.14:
                return "leaf_rib" if idx in (3, 4, 5) else "stem"
            if idx in (3, 4, 5):
                return "leaf_rib"
            if idx in (1, 2, 6, 7):
                return "leaf_hi" if 0.22 <= u_k <= 0.78 else "leaf"
            if idx in (0, 8):
                return "leaf"
            return "leaf_dk"

        vr_l = body.loft(rings, _lpal, closed=True, cap_start="stem")
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr_l[-1], pts[-1] + tan_end * 0.018, "leaf_hi")

        # 3 pairs of angled raised lateral veins along the broad upper blade (seated deeply in lamina)
        for v_frac in (0.34, 0.52, 0.70):
            idx0 = min(m - 3, max(2, int(round(v_frac * (m - 1)))))
            idx1 = min(m - 2, idx0 + 2)
            p0, t0, l0, n0 = frames[idx0]
            p1, _t1, l1, n1 = frames[idx1]
            w0 = ws[idx0].x
            w1 = ws[idx1].x
            h0 = ts[idx0].x
            h1 = ts[idx1].x
            for sgn in (1.0, -1.0):
                vp0 = p0 + l0 * (sgn * w0 * 0.08) + n0 * (h0 * 0.36)
                vp1 = (p0 + p1) * 0.5 + l0 * (sgn * w0 * 0.44) + n0 * (h0 * 0.44)
                vp2 = p1 + l1 * (sgn * w1 * 0.78) + n1 * (h1 * 0.38)
                catmull_tube(
                    body,
                    [vp0, vp1, vp2],
                    [(0.008, 0.007), (0.007, 0.006), (0.004, 0.004)],
                    segs=5,
                    samples=1,
                    pal_fn="leaf_rib",
                    cap_start="leaf_rib",
                    cap_end="leaf_rib",
                    up_hint=n0,
                )

    with mat_slot(body, "matte"):
        # Sculpted faceted emerald rosette collar seated deeply inside top of radish bulb (base_out == 0.000m)
        rosette_rings = [
            core.ellipse_ring(0.0, 0.004, 0.485, 0.145, 0.145, 16),
            core.ellipse_ring(0.0, 0.004, 0.532, 0.132, 0.132, 16),
            core.ellipse_ring(0.0, 0.004, 0.568, 0.094, 0.094, 16),
        ]
        body.loft(
            rosette_rings,
            lambda k, _i: "stem" if k == 0 else "leaf_dk",
            closed=True,
            cap_start="stem",
            cap_end="leaf",
        )

        # 5 lush broad gracefully curving emerald radish leaves radiating out of the crown:
        # (angle_deg, r_base, r_out, z_mid1, z_peak, z_tip, w_scale)
        leaf_specs = [
            (90.0,  0.018, 0.25, 0.21, 0.41, 0.52, 1.10),   # tall proud center-back radish leaf
            (30.0,  0.042, 0.54, 0.20, 0.38, 0.25, 1.06),   # sweeping broad upper-right radish leaf
            (150.0, 0.042, 0.54, 0.20, 0.38, 0.25, 1.06),   # sweeping broad upper-left radish leaf
            (-22.0, 0.040, 0.48, 0.16, 0.31, 0.13, 0.98),   # lush broad front-right fanning radish leaf
            (202.0, 0.040, 0.48, 0.16, 0.31, 0.13, 0.98),   # lush broad front-left fanning radish leaf
        ]
        for ang_deg, r_base, r_out, z_m1, z_pk, z_tp, w_scale in leaf_specs:
            ang = math.radians(ang_deg)
            ca, sa = math.cos(ang), math.sin(ang)
            # Base starts deeply inside the bulb at z=0.437 so appendage-seating passes cleanly
            p0 = crown + V((ca * r_base * 0.35, sa * r_base * 0.35, -0.068))
            p1 = crown + V((ca * (r_base + r_out * 0.18), sa * (r_base + r_out * 0.18), z_m1 * 0.62))
            p2 = crown + V((ca * (r_base + r_out * 0.44), sa * (r_base + r_out * 0.44), z_pk * 0.88))
            p3 = crown + V((ca * (r_base + r_out * 0.72), sa * (r_base + r_out * 0.72), z_pk * 0.94 + z_tp * 0.06))
            p4 = crown + V((ca * (r_base + r_out * 0.96), sa * (r_base + r_out * 0.96), z_pk * 0.42 + z_tp * 0.58))
            p5 = crown + V((ca * (r_base + r_out * 1.14), sa * (r_base + r_out * 1.14), z_tp))
            _radish_leaf(
                [p0, p1, p2, p3, p4, p5],
                [w * w_scale for w in (0.040, 0.068, 0.145, 0.172, 0.128, 0.016)],
                [0.030, 0.032, 0.034, 0.030, 0.020, 0.008],
                V((-ca * 0.30, -sa * 0.30, 0.95)).normalized(),
            )

    # 3) Sturdy rounded midnight-indigo feet grounded cleanly at Z=0 (matching vileplumejoe)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.136 * side, -0.008, 0.145), 0.090, 0.090, 0.082, "main", segs=12, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.136 * side, -0.008, 0.165), 0.074, 0.074),
                    ((0.138 * side, -0.032, 0.044), 0.066, 0.066),
                ],
                "main",
                segs=12,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
            _angled_oval_foot(body, side, tag, 0.140, -0.056, 0.094, 0.140, 0.060, 16.0, "main")

    bones = mk_bones(
        hip_z=0.145,
        top_z=0.42,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.22, 0.0, 0.28), (0.28, 0.0, 0.28)),
        leg_x=0.138,
        tail=((0.0, 0.20, 0.18), (0.0, 0.26, 0.16)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_vileplume(spec: dict):
    # Plump dark-indigo/navy-blue body with Joe's face prominently framed beneath the wide red brim,
    # short lively waving stubby arms, sturdy grounded navy feet, and a MASSIVE, lush, thick fleshy
    # 5-petal crimson-red Rafflesia canopy with convex undulating petals, curled outer edges, crisp
    # flush pale-cream circular spots, and a deep sculpted golden-orange central nectar cup with raised spotted rim.
    flush_c = (0.0, -0.012, 0.295)
    flush_r = (0.286, 0.262, 0.222)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "petal": "#d82938",
            "petal_hi": "#ee4854",
            "petal_dk": "#8c1420",
            "petal_rim": "#b41d2b",
            "spot": "#faf1da",
            "spot_rim": "#e5d5b5",
            "cup": "#e88c22",
            "cup_hi": "#f8b43c",
            "cup_dk": "#8a3a0a",
            "cup_pit": "#461804",
            "cup_spot": "#fbe8b4",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.015,
    )

    # Gentle forward tilt (+8.5 deg) displays the massive lush canopy, spots & nectar cup clearly
    # while keeping the front red brim comfortably high above Joe's forehead/eyes.
    tilt_rad = math.radians(8.5)
    ct, st = math.cos(tilt_rad), math.sin(tilt_rad)
    pivot_z = 0.590

    def _tilt(p: Vector) -> Vector:
        dz = p.z - pivot_z
        return V((p.x, p.y * ct - dz * st, pivot_z + p.y * st + dz * ct))

    def _petal_pt(ang: float, u: float, a_ring: float) -> Vector:
        """Surface point on thick fleshy undulating Rafflesia petal at radial frac u in [0..1]."""
        ca, sa = math.cos(ang), math.sin(ang)
        tx, ty = -sa, ca
        # Massive radial reach out to broad rounded petal rim
        rad = 0.115 + 0.615 * u
        # Convex fleshy dome rising robustly, undulating softly, and curling up at the broad outer rim
        curl_lip = 0.036 * ((max(0.0, u - 0.72) / 0.28) ** 1.40)
        z_arc = 0.585 + 0.092 * math.sin(math.pi * (u ** 0.70)) - 0.018 * (u ** 2.4) + curl_lip
        # Lush broad rounded heart-petal silhouette staying wide right out to the rolled outer edge
        w_prof = math.sin(math.pi * (0.14 + 0.82 * (u ** 0.60)))
        hw = (0.125 + 0.264 * w_prof) * max(0.24, math.sqrt(max(0.0, 1.0 - (u ** 5.2) * 0.90)))
        # Thick fleshy pillowy cross-section (thick middle, rounded rolled outer lip — never paper-thin)
        ht = (0.060 + 0.056 * math.sin(math.pi * (0.14 + 0.82 * (u ** 0.72)))) * max(0.28, 1.0 - (u ** 3.4) * 0.72)
        cw, sw = math.cos(a_ring), math.sin(a_ring)
        # Convex top dome + gently cupped lateral rim undulation
        dz_local = ht * (sw * (1.14 if sw > 0 else 0.78))
        cup_wave = 0.026 * (cw * cw) * math.sin(math.pi * u) + 0.012 * (cw * cw * cw * cw) * u
        px = ca * rad + tx * (hw * cw)
        py = sa * rad + ty * (hw * cw)
        pz = z_arc + dz_local + cup_wave
        return _tilt(V((px, py, pz)))

    def _rafflesia_petal(ang: float):
        """Thick fleshy convex closed-manifold Rafflesia petal with curled outer edge."""
        us = (0.0, 0.14, 0.28, 0.44, 0.60, 0.74, 0.86, 0.94, 0.985)
        n_ring = 20
        rings = [[_petal_pt(ang, u, 2.0 * math.pi * j / n_ring) for j in range(n_ring)] for u in us]

        def _ppal(k: int, j: int) -> str:
            a = 2.0 * math.pi * (j + 0.5) / n_ring
            sa = math.sin(a)
            if k >= 7:
                return "petal_rim" if sa >= -0.15 else "petal_dk"
            if sa > 0.20:
                return "petal_hi" if (k in (2, 3, 4, 5) and sa > 0.62) else "petal"
            return "petal_dk"

        vr = body.loft(rings, _ppal, closed=True, cap_start="petal_dk")
        tip_c = _petal_pt(ang, 1.0, 0.0)
        body.fan(vr[-1], tip_c, "petal_rim")

    def _flush_spot(ang: float, u: float, lat_frac: float, radius: float):
        """Crisp flush pale-cream circular spot seated smoothly into the convex petal dome."""
        a_center = math.pi * 0.5 + lat_frac * 0.82
        p_surf = _petal_pt(ang, u, a_center)
        pu = (_petal_pt(ang, min(0.99, u + 0.02), a_center) - _petal_pt(ang, max(0.0, u - 0.02), a_center)).normalized()
        pv = (_petal_pt(ang, u, a_center + 0.06) - _petal_pt(ang, u, a_center - 0.06)).normalized()
        nrm = pu.cross(pv).normalized()
        if nrm.z < 0:
            nrm = -nrm
        tv = nrm.cross(pu).normalized()
        tu = tv.cross(nrm).normalized()
        n_s = 12
        base_ring, mid_ring, top_ring = [], [], []
        for i in range(n_s):
            th = 2.0 * math.pi * i / n_s
            ox = tu * (radius * math.cos(th)) + tv * (radius * math.sin(th))
            base_ring.append(p_surf - nrm * 0.018 + ox * 1.02)
            mid_ring.append(p_surf + nrm * 0.002 + ox * 0.96)
            top_ring.append(p_surf + nrm * 0.004 + ox * 0.78)
        body.loft(
            [base_ring, mid_ring, top_ring],
            lambda k, _i: "spot_rim" if k == 0 else "spot",
            closed=True,
            cap_start="spot_rim",
            cap_end="spot",
        )

    # 1) Plump dark-indigo/navy-blue bulb body (28-seg smooth watertight loft)
    body.tag = "body"
    segs = 28
    vile_sec = core.Sec(
        [
            (0.088, 0.010, 0.178, 0.165, 0.172),
            (0.142, 0.008, 0.250, 0.230, 0.236),
            (0.215, 0.002, 0.285, 0.258, 0.264),
            (0.295, -0.008, 0.286, 0.262, 0.266),
            (0.375, -0.008, 0.264, 0.242, 0.246),
            (0.445, -0.002, 0.222, 0.206, 0.210),
            (0.505, 0.000, 0.172, 0.164, 0.166),
            (0.548, 0.000, 0.132, 0.128, 0.130),
        ],
        pf=0.97,
        pb=1.01,
    )
    with mat_slot(body, "matte"):
        _loft_closed_pole_body(body, vile_sec, segs, lambda _k, _i: "main", 0.318, 0.250, 0.250)

    # 2) Massive lush thick fleshy 5-petal crimson Rafflesia canopy & deep sculpted golden-orange nectar cup
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Deeply seated crimson under-calyx collar sealing flower cleanly onto navy body (base_out == 0.000m)
        collar_prof = (
            (0.495, 0.168, "petal_dk"),
            (0.540, 0.248, "petal_dk"),
            (0.585, 0.295, "petal_rim"),
            (0.625, 0.260, "petal"),
        )
        collar_rings = [
            [_tilt(V((r * math.cos(2.0 * math.pi * i / 24), r * math.sin(2.0 * math.pi * i / 24), z))) for i in range(24)]
            for z, r, _p in collar_prof
        ]
        body.loft(collar_rings, lambda k, _i: collar_prof[k][2], closed=True, cap_start="petal_dk", cap_end="petal")

        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            _rafflesia_petal(ang)
            # Symmetric circular spot distribution (mirrored across petal centerline on back petal, paired across L/R petals)
            sgn = 1.0 if k in (0, 1) else (-1.0 if k in (3, 4) else 1.0)
            for u_s, lat_s, rad_s in (
                (0.36, -0.34 * sgn, 0.056),
                (0.42, 0.36 * sgn, 0.048),
                (0.64, -0.06 * sgn, 0.068),
                (0.78, 0.34 * sgn, 0.040),
            ):
                _flush_spot(ang, u_s, lat_s, rad_s)

        # Deep sculpted golden-orange central nectar cup with thick raised spotted rim
        cup_prof = (
            (0.610, 0.222, "cup_dk"),
            (0.680, 0.266, "cup"),
            (0.758, 0.282, "cup"),
            (0.824, 0.264, "cup_hi"),
            (0.870, 0.224, "cup_hi"),
            (0.864, 0.178, "cup_hi"),
            (0.810, 0.154, "cup_dk"),
            (0.735, 0.128, "cup_dk"),
            (0.656, 0.095, "cup_pit"),
        )
        cup_rings = [
            [_tilt(V((r * math.cos(2.0 * math.pi * i / 24), r * math.sin(2.0 * math.pi * i / 24), z))) for i in range(24)]
            for z, r, _p in cup_prof
        ]
        body.loft(cup_rings, lambda k, _i: cup_prof[k][2], closed=True, cap_start="cup_dk", cap_end="cup_pit")

        # 10 crisp flush pale-cream/gold circular spots around the raised outer cup rim (symmetric across X=0)
        for i in range(10):
            az = math.radians(18.0 + 36.0 * i)
            ca, sa = math.cos(az), math.sin(az)
            n_c = V((ca * 0.85, sa * 0.85, 0.52)).normalized()
            p_c = _tilt(V((ca * 0.266, sa * 0.266, 0.810)))
            n_w = _tilt(V((ca * 0.266 + n_c.x, sa * 0.266 + n_c.y, 0.810 + n_c.z))) - p_c
            n_w.normalize()
            tu, tv = core.ortho_frame(n_w, V((0.0, 0.0, 1.0)))
            r_cs = 0.030
            b_ring = [p_c - n_w * 0.012 + (tu * math.cos(2.0 * math.pi * j / 8) + tv * math.sin(2.0 * math.pi * j / 8)) * r_cs for j in range(8)]
            t_ring = [p_c + n_w * 0.005 + (tu * math.cos(2.0 * math.pi * j / 8) + tv * math.sin(2.0 * math.pi * j / 8)) * (r_cs * 0.80) for j in range(8)]
            body.loft([b_ring, t_ring], "cup_spot", closed=True, cap_start="cup_spot", cap_end="cup_spot")

        # Sculpted central nectar boss & 5 radial stamen ridges deep inside the dark pit
        body.sphere(_tilt(V((0.0, 0.0, 0.668))), 0.068, 0.068, 0.044, "cup_dk", segs=12, rings=5)
        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            catmull_tube(
                body,
                [_tilt(V((ca * 0.036, sa * 0.036, 0.672))), _tilt(V((ca * 0.105, sa * 0.105, 0.706)))],
                [(0.022, 0.022), (0.014, 0.014)],
                segs=6,
                samples=1,
                pal_fn="cup",
                cap_start="cup",
                cap_end="cup_dk",
            )

    # 3) Short lively waving stubby dark-indigo arms seated cleanly in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.244 * side, -0.020, 0.285), 0.080, 0.076, 0.074, "main", segs=12, rings=6)
        _puff_arm(body, side, tag, (0.242, -0.020, 0.285), (0.328, -0.074, 0.316), (0.388, -0.134, 0.352), 0.078, 0.062, "main", segs=12)

    # 4) Sturdy grounded dark-indigo/navy feet seated cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.140 * side, 0.002, 0.165), 0.092, 0.092, 0.084, "main", segs=12, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.140 * side, 0.002, 0.180), 0.076, 0.076),
                    ((0.142 * side, -0.028, 0.042), 0.066, 0.066),
                ],
                "main",
                segs=12,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
            _angled_oval_foot(body, side, tag, 0.144, -0.058, 0.092, 0.136, 0.056, 18.0, "main")

    bones = mk_bones(
        hip_z=0.175,
        top_z=0.44,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.242, -0.020, 0.285), (0.402, -0.140, 0.365)),
        leg_x=0.142,
        tail=((0.0, 0.20, 0.18), (0.0, 0.26, 0.16)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_ninetales(spec: dict):
    # Regal, aristocratic golden-cream Gen-1 Ninetales kitsune (matching v43 flareonjoe & v45 arcaninejoe):
    # sculpted slender fox body, lush swept-back faceted head crest plumes & ruffled fox neck collar
    # cleanly framing Joe's face, deeply seated dark-lined fox ears, slender tapered legs with dainty paws,
    # and a majestic wide outward-sweeping 3D arched fan of 9 curving tapered tails tipped with fiery amber-orange.
    head_c = (0.0, -0.32, 0.76)
    head_r = (0.168, 0.158, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream": "#fcf6de",
            "gold": "#e2c068",
            "flame": "#e88428",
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
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _plume(base, mid, tip, width, thick=None, pal_m="hi", pal_t="cream", segs=7):
        th = thick if thick is not None else width * 0.62
        body.fur_plume(base, mid, tip, width, th, pal_m, pal_t, segs=segs)

    # --- 1. Head: dainty fox cheeks, deeply seated dark-lined fox ears, lush swept-back head crest plumes ---
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Delicate tucked cheek fluff framing lower jaw cleanly (zero poking spikes)
            body.sphere((0.082 * side, hy - 0.010, hz - 0.048), 0.050, 0.050, 0.038, "main", segs=10, rings=5)
            _plume(
                V((0.072 * side, hy + 0.015, hz - 0.040)),
                V((0.125 * side, hy + 0.070, hz - 0.068)),
                V((0.142 * side, hy + 0.130, hz - 0.105)),
                0.080,
                0.050,
                "hi",
                "main",
                segs=6,
            )
            # Alert pointed fox ears with dark-brown inner hollows & gold tips, deeply seated inside skull
            body.sphere((0.080 * side, hy + 0.018, hz + 0.080), 0.048, 0.048, 0.046, "main", segs=8, rings=5)
            ear_path = [
                V((0.072 * side, hy + 0.016, hz + 0.070)),
                V((0.154 * side, hy + 0.028, hz + 0.194)),
                V((0.222 * side, hy + 0.046, hz + 0.305)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.076, 0.064, 0.015],
                [0.036, 0.026, 0.009],
                "main",
                "inner",
                trough=0.020,
                hint=(0.12 * side, -0.98, 0.10),
                tip_from=0.72,
                pal_tip="gold",
                segs=12,
                samples=3,
            )

        # Lush swept-back faceted golden-cream kitsune head crest plumes (matching arcaninejoe craft, zero face clipping)
        cr = V((hx, hy + 0.022, hz + head_r[2] * 0.54))
        body.sphere(V((hx, hy + 0.048, hz + head_r[2] * 0.62)), 0.086, 0.086, 0.052, "hi", segs=12, rings=6)
        # Central grand arching crown plumes
        _plume(cr + V((0.0, 0.002, 0.016)), V((hx, hy + 0.06, hz + 0.245)), V((hx, hy + 0.26, hz + 0.275)), 0.142, 0.092, "hi", "cream", segs=8)
        _plume(cr + V((0.0, 0.032, 0.012)), V((hx, hy + 0.15, hz + 0.215)), V((hx, hy + 0.34, hz + 0.190)), 0.128, 0.084, "hi", "main", segs=7)
        _plume(cr + V((0.0, 0.050, 0.002)), V((hx, hy + 0.19, hz + 0.145)), V((hx, hy + 0.36, hz + 0.090)), 0.112, 0.072, "main", "gold", segs=7)
        # Flanking swept-back crest locks framing crown cleanly behind ears
        for side in (1, -1):
            _plume(
                cr + V((0.026 * side, 0.004, 0.004)),
                V((hx + 0.090 * side, hy + 0.075, hz + 0.215)),
                V((hx + 0.165 * side, hy + 0.225, hz + 0.210)),
                0.118,
                0.078,
                "hi",
                "cream",
                segs=7,
            )
            _plume(
                cr + V((0.044 * side, 0.024, -0.010)),
                V((hx + 0.125 * side, hy + 0.125, hz + 0.155)),
                V((hx + 0.205 * side, hy + 0.255, hz + 0.115)),
                0.104,
                0.068,
                "hi",
                "main",
                segs=7,
            )

    # --- 2. Slender aristocratic fox body + graceful arched neck + ruffled fox neck collar ---
    body.tag = "body"
    chest_p = V((0.0, -0.175, 0.445))
    mid_p = V((0.0, 0.035, 0.410))
    hip_p = V((0.0, 0.250, 0.425))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [chest_p + V((0.0, -0.035, 0.025)), chest_p, mid_p, hip_p, hip_p + V((0.0, 0.045, 0.0))],
            [(0.132, 0.136), (0.164, 0.168), (0.134, 0.132), (0.154, 0.152), (0.112, 0.110)],
            segs=16,
            samples=3,
            pal_fn=lambda k, i: "hi" if (i in core.ring_front_set(16, 2) and k < 7) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Graceful arched kitsune neck bridging chest smoothly into skull
        neck_b = chest_p + V((0.0, -0.02, 0.075))
        neck_m = V((0.0, -0.265, 0.595))
        neck_t = V((0.0, hy + 0.02, hz - head_r[2] * 0.30))
        catmull_tube(
            body,
            [neck_b, neck_m, neck_t],
            [(0.122, 0.118), (0.098, 0.094), (0.090, 0.086)],
            segs=14,
            samples=3,
            pal_fn=lambda _k, i: "hi" if i in core.ring_front_set(14, 2) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((1.0, 0.0, 0.0)),
        )

        # Ruffled fox neck collar (layered radial fur plumes matching flareonjoe & arcaninejoe, zero face clipping)
        ruff_c = V((0.0, -0.230, 0.518))
        body.rounded_belt_or_collar(ruff_c + V((0.0, 0.014, 0.010)), 0.126, 0.114, 0.092, "hi", "cream", segs=14)
        for row_cnt, row_rx, row_ry, p_len, p_w, z_off, droop, ang_span in (
            (9, 0.130, 0.116, 0.128, 0.118, -0.026, -0.096, 1.50),
            (7, 0.118, 0.106, 0.102, 0.104, 0.026, -0.052, 1.36),
        ):
            for i in range(row_cnt):
                frac = -1.0 + 2.0 * i / max(1, row_cnt - 1)
                ang = -math.pi * 0.5 + frac * ang_span
                dv = V((math.cos(ang), math.sin(ang), 0.0))
                front_w = max(0.0, -dv.y)
                ln = p_len * (1.0 + 0.18 * front_w)
                dr = droop * (1.0 + 0.36 * front_w)
                b_pt = ruff_c + V((dv.x * row_rx * 0.55, dv.y * row_ry * 0.55, z_off))
                m_pt = ruff_c + V((dv.x * (row_rx + ln * 0.52), dv.y * (row_ry + ln * 0.52) + 0.026 * abs(dv.x), z_off + dr * 0.35))
                t_pt = ruff_c + V((dv.x * (row_rx + ln), dv.y * (row_ry + ln) + 0.060 * abs(dv.x), z_off + dr))
                _plume(b_pt, m_pt, t_pt, p_w, p_w * 0.62, "hi", "cream", segs=7)

        # Flowing central chest mane cascade sweeping smoothly down sternum between forelegs
        bib_c = chest_p + V((0.0, -0.078, 0.028))
        _plume(bib_c + V((0.0, -0.01, 0.05)), bib_c + V((0.0, -0.075, -0.06)), bib_c + V((0.0, -0.015, -0.21)), 0.140, 0.088, "hi", "cream", segs=7)
        for side in (1, -1):
            _plume(
                bib_c + V((0.045 * side, 0.00, 0.04)),
                bib_c + V((0.105 * side, -0.03, -0.05)),
                bib_c + V((0.085 * side, 0.04, -0.17)),
                0.112,
                0.072,
                "hi",
                "main",
                segs=7,
            )

    # --- 3. Slender tapered fox legs & dainty 3-clawed paws ---
    leg_r = 0.054
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.096 * side, -0.165, 0.415), 0.076, 0.080, 0.076, "main", segs=10, rings=5)
        body.tag = tag
        sh = V((0.112 * side, -0.165, 0.415))
        body.sphere(sh, 0.062, 0.064, 0.062, "main", segs=10, rings=5)
        el = V((0.118 * side, -0.145, 0.232))
        wr = V((0.104 * side, -0.180, 0.038))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(leg_r * 1.24, leg_r * 1.18), (leg_r * 0.86, leg_r * 0.82), (leg_r * 0.68, leg_r * 0.66)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.104 * side, -0.198, 0.0, 0.050, 0.074, 0.028, "main", pal_claw="horn", claw_count=3, claw_len=0.024, claw_r=0.008)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.098 * side, 0.240, 0.415), 0.080, 0.086, 0.080, "main", segs=10, rings=5)
        body.tag = tag
        hp = V((0.114 * side, 0.240, 0.415))
        body.sphere(hp, 0.066, 0.070, 0.066, "main", segs=10, rings=5)
        kn = V((0.124 * side, 0.205, 0.258))
        hk = V((0.118 * side, 0.285, 0.138))
        an = V((0.112 * side, 0.240, 0.038))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, an],
                [(leg_r * 1.32, leg_r * 1.28), (leg_r * 0.94, leg_r * 0.90), (leg_r * 0.74, leg_r * 0.72), (leg_r * 0.66, leg_r * 0.64)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.112 * side, 0.222, 0.0, 0.050, 0.074, 0.028, "main", pal_claw="horn", claw_count=3, claw_len=0.024, claw_r=0.008)

    # --- 4. MAJESTIC wide outward-sweeping 3D arched fan of 9 gracefully curving tapered tails tipped with fiery amber-orange ---
    body.tag = "tail"
    rump = V((0.0, 0.278, 0.430))
    with mat_slot(body, "matte"):
        body.sphere(rump, 0.106, 0.106, 0.100, "main", segs=12, rings=6)
        # 5 wide sweeping outer/lower tails + 4 soaring arched inner/upper tails forming a lush 3D crescent fan
        # (az_deg, reach_x, reach_y, lift_mid, lift_tip, curl_x, curl_y, z_base_off)
        tail_specs = (
            (-82.0, 0.88, 0.42, 0.00, 0.42, -0.08, -0.14, -0.02),
            (-50.0, 0.78, 0.64, 0.08, 0.56, -0.07, -0.10, -0.01),
            (0.0,   0.00, 0.86, 0.18, 0.64,  0.00, -0.12,  0.01),
            (50.0,  0.78, 0.64, 0.08, 0.56,  0.07, -0.10, -0.01),
            (82.0,  0.88, 0.42, 0.00, 0.42,  0.08, -0.14, -0.02),
            (-66.0, 0.74, 0.52, 0.22, 0.64,  0.06, -0.11,  0.02),
            (-26.0, 0.48, 0.76, 0.24, 0.70,  0.06, -0.12,  0.03),
            (26.0,  0.48, 0.76, 0.24, 0.70, -0.06, -0.12,  0.03),
            (66.0,  0.74, 0.52, 0.22, 0.64, -0.06, -0.11,  0.02),
        )
        for az_deg, reach, back, lift_mid, lift_tip, curl_x, curl_y, z_off in tail_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            p0 = rump + V((sx * 0.035, 0.0, z_off * 0.5))
            p1 = rump + V((sx * reach * 0.34 + curl_x * 0.3, sy * back * 0.34, lift_mid * 0.26 + z_off))
            p2 = rump + V((sx * reach * 0.68 - curl_x * 0.6, sy * back * 0.70, lift_mid * 0.88 + z_off))
            p3 = rump + V((sx * reach * 0.94 + curl_x * 0.4, sy * back * 0.96, lift_tip * 0.60 + z_off))
            p4 = rump + V((sx * reach * 1.04 - curl_x * 0.2, sy * back * 1.06 + curl_y * 0.4, lift_tip * 0.88 + z_off))
            p5 = rump + V((sx * reach * 0.96 + curl_x * 0.6, sy * back * 0.98 + curl_y, lift_tip * 1.08 + z_off))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4, p5],
                [
                    (0.048, 0.048),
                    (0.090, 0.084),
                    (0.110, 0.102),
                    (0.088, 0.080),
                    (0.048, 0.044),
                    (0.008, 0.008),
                ],
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: "vermilion" if k >= 12 else ("flame" if k >= 10 else ("hi" if k >= 5 else "main")),
                cap_start="main",
                cap_end="vermilion",
                up_hint=V((0.0, 0.0, 1.0)),
            )

    bones = [
        ("Root", None, (0.0, 0.03, 0.34), (0.0, 0.03, 0.41)),
        ("Body", "Root", (0.0, 0.03, 0.41), (0.0, -0.175, 0.445)),
        ("Head", "Body", (0.0, -0.175, 0.445), (0.0, hy, hz + head_r[2] + 0.08)),
        ("Tail", "Body", tuple(rump), (0.0, 0.85, 0.92)),
        ("Arm.L", "Root", (0.112, -0.165, 0.415), (0.104, -0.180, 0.02)),
        ("Arm.R", "Root", (-0.112, -0.165, 0.415), (-0.104, -0.180, 0.02)),
        ("Leg.L", "Root", (0.114, 0.240, 0.415), (0.112, 0.240, 0.02)),
        ("Leg.R", "Root", (-0.114, 0.240, 0.415), (-0.112, 0.240, 0.02)),
    ]
    render_spec = dict(spec, target_z=0.54, ortho_scale=2.26)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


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
