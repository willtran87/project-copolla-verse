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


def spiral_curl(part: core.Part, P, N, up, r0: float, turns: float, tube_r: float, pal: str, sgn: float = 1.0, lift: float = 0.020, segs: int = 7):
    """Raised spiral lock lying on a surface at point P with outward normal N (forehead curl)."""
    P, N = V(P), V(N).normalized()
    u = (V(up) - N * V(up).dot(N)).normalized()
    w = N.cross(u).normalized()
    pts, rad = [], []
    n = 22
    for i in range(n + 1):
        t = i / n
        a = math.pi * 0.35 + sgn * turns * 2.0 * math.pi * t
        r = r0 * (1.0 - 0.80 * t)
        pts.append(P + N * (lift + 0.016 * (1.0 - t)) + u * (math.cos(a) * r) + w * (math.sin(a) * r))
        rad.append(tube_r * (0.55 + 0.45 * math.sin(math.pi * min(1.0, t * 1.15 + 0.15))) * (1.0 - 0.35 * t))
    catmull_tube(part, pts, [(r, r * 0.9) for r in rad], segs=segs, samples=1, pal_fn=pal, cap_start=pal, cap_end=pal, up_hint=N)
    part.sphere(P + N * (lift * 0.4), r0 * 0.62, r0 * 0.62, tube_r * 0.9, pal, segs=8, rings=4)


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
    c = (0.0, 0.0, 0.40)
    r = (0.372, 0.345, 0.350)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#4b3a4d", "curl": "#fbb9d2"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r[0] + 0.006, r[1] + 0.006, r[2] + 0.006),
        flush_scale=(0.80, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        blob_loft(body, [(c[0], c[1], c[2], r[0], r[1], r[2])], n_rings=18, segs=28, pal=lambda z, ph: "dark" if z < 0.12 else "main")

    # --- body-tagged ears + forehead curl (continuous single-piece balloon body) ---
    body.tag = "body"
    for side in (1, -1):
        base = V((0.215 * side, 0.01, 0.58))
        path = [base, V((0.255 * side, 0.0, 0.69)), V((0.300 * side, -0.01, 0.80)), V((0.330 * side, -0.01, 0.905))]
        with mat_slot(body, "matte"):
            leaf_tube(body, path, [0.095, 0.092, 0.062, 0.020], [0.050, 0.044, 0.030, 0.012], "main", "earin", trough=0.026, hint=(0.0, -1.0, 0.0), segs=8, samples=2)
    elev = math.radians(66.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(c) + V((nrm.x * r[0] * 0.94, nrm.y * r[1] * 0.98, nrm.z * r[2] * 0.99))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.088, 1.25, 0.034, "main", sgn=-1.0, lift=0.018)

    # --- stubby arms + round feet ---
    stub_arm(body, 1, "arm_l", (0.32, 0.0, 0.36), (0.40, -0.05, 0.40), (0.46, -0.10, 0.45), 0.068, 0.054, "main")
    stub_arm(body, -1, "arm_r", (0.32, 0.0, 0.36), (0.40, -0.05, 0.40), (0.46, -0.10, 0.45), 0.068, 0.054, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.150, -0.115, 0.098, 0.125, 0.056, "main", None)
    body.tag = "tail"
    body.sphere((0.0, 0.34, 0.28), 0.05, 0.05, 0.05, "main", segs=7, rings=4)

    bones = mk_bones(hip_z=0.22, top_z=0.58, head=(0.0, 0.0, 0.92), arm_l=((0.32, 0.0, 0.36), (0.46, -0.10, 0.45)), leg_x=0.15, tail=((0.0, 0.30, 0.28), (0.0, 0.38, 0.30)))
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.24, 0.40))


def build_wigglytuff(spec: dict):
    # Plump round balloon body with big cream oval belly and softer angled bunny ears
    head = (0.0, -0.05, 0.56, 0.285, 0.265, 0.250)
    belly = (0.0, 0.020, 0.26, 0.335, 0.285, 0.265)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#5a3444", "curl": "#f5aec7"},
        face_mode="flush",
        flush_c=head[:3],
        flush_r=(head[3] + 0.006, head[4] + 0.006, head[5] + 0.006),
        flush_scale=(0.80, 0.76),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "body"

    def wpal(z, ph):
        # Big plush cream oval belly patch covering the front torso (top <= 0.41, clear of Joe's chin)
        q = (ph / math.radians(66.0)) ** 2 + ((z - 0.225) / 0.180) ** 2
        return "hi" if q < 1.0 else "main"

    def wwarp(z, ph):
        if z >= 0.34:
            return 1.0, 1.0
        q = (ph / math.radians(68.0)) ** 2 + ((z - 0.215) / 0.125) ** 2
        bulge = 0.035 * max(0.0, 1.0 - q) ** 0.5 if q < 1.0 else 0.0
        return 1.0, 1.0 + bulge

    with mat_slot(body, "matte"):
        blob_loft(body, [head, belly], n_rings=24, segs=32, p=10.0, pal=wpal, warp=wwarp)

    body.tag = "body"
    # Softer rounded bunny ears angled outward with dark inner hollows
    for side in (1, -1):
        path = [
            V((0.145 * side, -0.02, 0.71)),
            V((0.205 * side, -0.025, 0.83)),
            V((0.275 * side, -0.035, 0.95)),
            V((0.340 * side, -0.045, 1.05)),
            V((0.380 * side, -0.050, 1.11)),
        ]
        with mat_slot(body, "matte"):
            leaf_tube(
                body,
                path,
                [0.092, 0.105, 0.102, 0.075, 0.028],
                [0.048, 0.045, 0.040, 0.030, 0.014],
                "main",
                "earin",
                trough=0.032,
                hint=(0.0, -1.0, 0.0),
                segs=10,
                samples=3,
            )
    # Bold swirled forehead curl
    elev = math.radians(68.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(head[:3]) + V((0.0, nrm.y * head[4] * 0.96, nrm.z * head[5] * 0.99))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.096, 1.30, 0.040, "main", sgn=-1.0, lift=0.020)

    # Cute stubby arms and rounded pink feet
    stub_arm(body, 1, "arm_l", (0.31, 0.0, 0.34), (0.39, -0.05, 0.37), (0.45, -0.10, 0.41), 0.068, 0.054, "main")
    stub_arm(body, -1, "arm_r", (0.31, 0.0, 0.34), (0.39, -0.05, 0.37), (0.45, -0.10, 0.41), 0.068, 0.054, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.145, -0.105, 0.092, 0.125, 0.052, "main", None)
    body.tag = "tail"
    body.sphere((0.0, 0.33, 0.15), 0.058, 0.058, 0.052, "main", segs=8, rings=4)

    bones = mk_bones(
        hip_z=0.18,
        top_z=0.55,
        head=(0.0, 0.0, 0.95),
        arm_l=((0.31, 0.0, 0.34), (0.45, -0.10, 0.41)),
        leg_x=0.145,
        tail=((0.0, 0.30, 0.15), (0.0, 0.38, 0.16)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.30, 0.56))


def build_clefable(spec: dict):
    # Plump fairy body, swirled forehead curl, dark-tipped pointed ears, neat scalloped back wings
    head = (0.0, -0.02, 0.56, 0.305, 0.270, 0.255)
    belly = (0.0, 0.020, 0.28, 0.350, 0.315, 0.295)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tip": "#4a3a3f", "wing2": "#c97b96", "foot": "#f9f1f4"},
        face_mode="flush",
        flush_c=head[:3],
        flush_r=(head[3] + 0.006, head[4] + 0.006, head[5] + 0.006),
        flush_scale=(0.78, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        blob_loft(body, [head, belly], n_rings=24, segs=32, p=9.0, pal=lambda z, ph: "main")

    body.tag = "body"
    # Broad pointed ears angling outward with dark-brown tips
    for side in (1, -1):
        path = [
            V((0.155 * side, 0.010, 0.69)),
            V((0.235 * side, 0.005, 0.78)),
            V((0.315 * side, -0.004, 0.86)),
            V((0.388 * side, -0.012, 0.92)),
            V((0.445 * side, -0.018, 0.96)),
        ]
        with mat_slot(body, "matte"):
            leaf_tube(
                body,
                path,
                [0.120, 0.122, 0.098, 0.062, 0.018],
                [0.052, 0.046, 0.036, 0.024, 0.010],
                "main",
                "hi",
                trough=0.022,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.62,
                pal_tip="tip",
                segs=10,
                samples=3,
            )
    # Prominent swirled forehead curl
    elev = math.radians(72.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(head[:3]) + V((0.0, nrm.y * head[4] * 0.96, nrm.z * head[5] * 0.99))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.102, 1.35, 0.042, "main", sgn=-1.0, lift=0.018)

    # Raised plump arms with 3-fingered hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        stub_arm(body, side, tag, (0.31, 0.0, 0.44), (0.43, -0.06, 0.54), (0.50, -0.10, 0.63), 0.072, 0.054, "main", "main")
        body.tag = tag
        hd = V((0.50 * side, -0.10, 0.63))
        with mat_slot(body, "matte"):
            for dx, dz in ((-0.026, 0.034), (0.016, 0.044), (0.044, 0.014)):
                body.cone(hd, hd + V((dx * side, -0.01, dz)), 0.022, "main", segs=5)

    # Neat 3-lobed scalloped pink fairy wings weighted solidly to "body" (zero animation detachment)
    body.tag = "body"
    for side in (1, -1):
        with mat_slot(body, "matte"):
            body.sphere((0.18 * side, 0.21, 0.49), 0.095, 0.050, 0.125, "wing", segs=8, rings=5)
            for wx, wy, wz, rx, ry, rz in (
                (0.32, 0.24, 0.62, 0.128, 0.036, 0.082),
                (0.39, 0.25, 0.50, 0.140, 0.036, 0.084),
                (0.33, 0.24, 0.38, 0.115, 0.036, 0.074),
            ):
                body.sphere((wx * side, wy, wz), rx, ry, rz, "wing", segs=10, rings=6)
                body.sphere((wx * 0.86 * side, wy - 0.014, wz), rx * 0.72, ry * 0.85, rz * 0.72, "wing2", segs=8, rings=4)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.155, -0.10, 0.102, 0.130, 0.056, "main", "foot")

    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [(0.02, 0.25, 0.18), (0.10, 0.39, 0.15), (0.22, 0.46, 0.28), (0.24, 0.43, 0.43)],
            [(0.088, 0.084), (0.078, 0.074), (0.058, 0.054), (0.034, 0.034)],
            segs=9,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = mk_bones(
        hip_z=0.20,
        top_z=0.56,
        head=(0.0, 0.0, 0.96),
        arm_l=((0.31, 0.0, 0.44), (0.49, -0.10, 0.63)),
        leg_x=0.155,
        tail=((0.0, 0.25, 0.18), (0.24, 0.43, 0.43)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.26, 0.58))


def build_vulpix(spec: dict):
    # Compact sleek fox silhouette, larger rounded ears, lush curled orange bangs,
    # and 6 rounded curling fox tails cascading gracefully from the rump.
    head_c = (0.0, -0.29, 0.47)
    head_r = (0.160, 0.145, 0.140)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"cream": "#f2e4cc", "paw": "#7a311e", "bang": "#e88c4a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=12,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Larger broad fox ears with dark-brown inner/tips
    for side in (1, -1):
        path = [
            V((0.095 * side, head_c[1] + 0.012, head_c[2] + 0.095)),
            V((0.165 * side, head_c[1] + 0.018, head_c[2] + 0.185)),
            V((0.235 * side, head_c[1] + 0.024, head_c[2] + 0.255)),
        ]
        with mat_slot(body, "matte"):
            leaf_tube(
                body,
                path,
                [0.072, 0.062, 0.016],
                [0.032, 0.026, 0.009],
                "main",
                "dark",
                trough=0.016,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.68,
                pal_tip="dark",
                segs=8,
                samples=3,
            )

    # Lush curled orange forehead bangs (3 coiled locks sweeping up & forward)
    with mat_slot(body, "matte"):
        for side, bx, bz, r_curl, yaw in (
            (0.0, 0.0, 0.142, 0.068, 0.0),
            (1.0, 0.074, 0.124, 0.056, 0.35),
            (-1.0, -0.074, 0.124, 0.056, -0.35),
        ):
            curl_c = V((head_c[0] + bx, head_c[1] - 0.025, head_c[2] + bz))
            p0 = curl_c + V((0.0, 0.050, -0.025))
            p1 = curl_c + V((0.015 * side, 0.010, 0.048))
            p2 = curl_c + V((0.028 * side, -0.052, 0.036))
            p3 = curl_c + V((0.020 * side, -0.068, -0.018))
            catmull_tube(
                body,
                [p0, p1, p2, p3],
                [(r_curl * 0.72, r_curl * 0.68), (r_curl * 0.96, r_curl * 0.92), (r_curl * 0.82, r_curl * 0.80), (r_curl * 0.52, r_curl * 0.52)],
                segs=8,
                samples=2,
                pal_fn="bang",
                cap_start="bang",
                cap_end="bang",
            )
            body.sphere(p2, r_curl * 0.72, r_curl * 0.72, r_curl * 0.72, "bang", segs=8, rings=5)

    # Compact sturdy quadruped fox torso with cream chest & belly
    body.tag = "body"
    tz = 0.305
    segs = 12
    rows = [
        (-0.23, tz + 0.03, 0.105, 0.105),
        (-0.15, tz + 0.01, 0.142, 0.142),
        (-0.02, tz - 0.005, 0.144, 0.140),
        (0.11, tz, 0.138, 0.135),
        (0.22, tz + 0.01, 0.142, 0.138),
        (0.29, tz + 0.015, 0.098, 0.100),
    ]
    rings = []
    for cy, cz, rx, rz in rows:
        pts = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            pts.append(V((rx * math.sin(a), cy, cz - rz * math.cos(a))))
        rings.append(pts)

    def fox_pal(k, i):
        return "cream" if (i in (0, 1, segs - 1) and k in (0, 1, 2, 3)) else "main"

    with mat_slot(body, "matte"):
        body.loft(rings, fox_pal, closed=True, cap_start="cream", cap_end="main")
    neck_bridge(body, (0.0, -0.20, tz + 0.045), 0.102, 0.098, head_c, (1, 1, 1), "main", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.22, tz + 0.01), 0.105, 0.075, 0.102, "cream", segs=8, rings=5)

    # Sturdy compact fox legs with dark brown paws
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.096, -0.15),
        ("arm_r", True, -1, 0.096, -0.15),
        ("leg_l", False, 1, 0.100, 0.19),
        ("leg_r", False, -1, 0.100, 0.19),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, tz - 0.02, 0.052, 0.031, "main", "paw", pal_claw="cream", claw_count=3)

    # 6 rounded curling fox tails cascading gracefully from the rump (not straight-up fork)
    body.tag = "tail"
    rump = V((0.0, 0.27, tz + 0.02))
    fan_specs = (
        (-74.0, 0.34, 0.12, 0.24),
        (-45.0, 0.40, 0.24, 0.30),
        (-16.0, 0.44, 0.34, 0.34),
        (16.0, 0.44, 0.34, 0.34),
        (45.0, 0.40, 0.24, 0.30),
        (74.0, 0.34, 0.12, 0.24),
    )
    with mat_slot(body, "matte"):
        for az_deg, reach, lift, back in fan_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            p0 = rump + V((sx * 0.04, 0.0, 0.0))
            p1 = rump + V((sx * reach * 0.55, sy * back * 0.55, lift * 0.35))
            p2 = rump + V((sx * reach * 0.96, sy * back * 1.05, lift * 0.85))
            p3 = p2 + V((sx * 0.04, 0.03, 0.08))
            p4 = p3 + V((-sx * 0.06, -0.08, 0.01))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4],
                [(0.038, 0.038), (0.052, 0.052), (0.064, 0.064), (0.058, 0.058), (0.038, 0.038)],
                segs=8,
                samples=2,
                pal_fn="bang",
                cap_start="main",
                cap_end="bang",
            )
            body.sphere(p3, 0.062, 0.062, 0.062, "bang", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, tz)),
        ("Body", "Root", (0.0, 0.02, tz), (0.0, -0.20, tz + 0.045)),
        ("Head", "Body", (0.0, -0.20, tz + 0.045), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.27, tz + 0.02), (0.0, 0.55, tz + 0.22)),
        ("Arm.L", "Root", (0.096, -0.15, tz - 0.02), (0.096, -0.15, 0.03)),
        ("Arm.R", "Root", (-0.096, -0.15, tz - 0.02), (-0.096, -0.15, 0.03)),
        ("Leg.L", "Root", (0.100, 0.19, tz - 0.02), (0.100, 0.19, 0.03)),
        ("Leg.R", "Root", (-0.100, 0.19, tz - 0.02), (-0.100, 0.19, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_zubat(spec: dict):
    head_c = (0.0, -0.06, 0.54)
    head_r = (0.165, 0.150, 0.155)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ear_in": "#884498", "wing_dk": "#4a2468"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.44), 0.150, 0.145, 0.175, "main", segs=10, rings=7)
        # Pointed bat ears
        body.tag = "head"
        for side in (1, -1):
            body.cone((0.10 * side, -0.03, 0.65), (0.21 * side, 0.02, 0.88), (0.070, 0.032), "main", segs=5, r_tip=0.012)
            body.cone((0.105 * side, -0.045, 0.65), (0.19 * side, 0.005, 0.84), (0.042, 0.018), "ear_in", segs=4, r_tip=0.008)

    # Arched finger-spar bat wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        bat_wing(
            body,
            side,
            tag,
            (0.13, 0.03, 0.50),
            (0.36, 0.06, 0.74),
            (0.68, 0.12, 0.80),
            [(0.58, 0.10, 0.42), (0.40, 0.07, 0.36), (0.20, 0.04, 0.34)],
            "main",
            "wing",
            thumb_claw=False,
        )

    # Forked twin ribbon tails
    body.tag = "tail"
    for side in (1, -1):
        catmull_tube(
            body,
            [V((0.025 * side, 0.05, 0.30)), V((0.085 * side, 0.14, 0.18)), V((0.145 * side, 0.22, 0.06))],
            [(0.026, 0.020), (0.020, 0.016), (0.008, 0.008)],
            segs=5,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="dark",
        )

    bones = mk_bones(
        hip_z=0.34,
        top_z=0.52,
        head=(0.0, -0.05, 0.82),
        arm_l=((0.13, 0.03, 0.50), (0.68, 0.12, 0.80)),
        leg_x=0.08,
        tail=((0.0, 0.05, 0.30), (0.0, 0.22, 0.06)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.20)


def build_golbat(spec: dict):
    # Flush face embedded cleanly onto upper forehead/brow; wide gaping mouth with 4 sharp fangs BELOW face!
    flush_c = (0.0, -0.01, 0.59)
    flush_r = (0.178, 0.158, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#2e1640", "tongue": "#b84472", "fang": "#f8f6ec", "ear_in": "#8a4298"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.66),
        flush_tag="body",
        flush_protrude=0.008,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plump bat torso-head + blended upper cranium so Joe face & ears seat 100% flush
        body.sphere((0.0, 0.04, 0.46), 0.245, 0.210, 0.295, "main", segs=12, rings=8)
        body.sphere((0.0, -0.01, 0.59), 0.178, 0.158, 0.152, "main", segs=10, rings=6)
        # Wide gaping dark-purple maw recess below Joe's chin (z = 0.22..0.46)
        body.sphere((0.0, -0.145, 0.36), 0.175, 0.065, 0.115, "maw", segs=10, rings=6)
        body.sphere((0.0, -0.165, 0.31), 0.115, 0.045, 0.040, "tongue", segs=8, rings=4)

    # 4 sharp white fangs (2 upper pointing down from under chin, 2 lower pointing up)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.095 * side, -0.175, 0.465), (0.090 * side, -0.190, 0.375), (0.028, 0.024), "fang", segs=4, r_tip=0.005)
            body.cone((0.088 * side, -0.175, 0.255), (0.085 * side, -0.188, 0.340), (0.026, 0.022), "fang", segs=4, r_tip=0.005)

    body.tag = "body"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.cone((0.095 * side, 0.01, 0.65), (0.24 * side, 0.04, 0.92), (0.082, 0.038), "main", segs=5, r_tip=0.012)
            body.cone((0.098 * side, -0.005, 0.65), (0.22 * side, 0.025, 0.88), (0.048, 0.020), "ear_in", segs=4, r_tip=0.008)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        bat_wing(
            body,
            side,
            tag,
            (0.20, 0.06, 0.52),
            (0.46, 0.08, 0.78),
            (0.84, 0.14, 0.84),
            [(0.72, 0.12, 0.44), (0.50, 0.09, 0.36), (0.26, 0.06, 0.34)],
            "main",
            "wing",
            thumb_claw=False,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.115 * side, 0.02, 0.21), 0.052, 0.054),
                    ((0.125 * side, -0.01, 0.10), 0.042, 0.044),
                    ((0.125 * side, -0.03, 0.025), 0.040, 0.042),
                ],
                "main",
                segs=7,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.125, -0.04, 0.072, 0.105, 0.045, "main", "dark")

    bones = mk_bones(
        hip_z=0.26,
        top_z=0.58,
        head=(0.0, -0.02, 0.88),
        arm_l=((0.20, 0.06, 0.52), (0.84, 0.14, 0.84)),
        leg_x=0.125,
        tail=((0.0, 0.22, 0.26), (0.0, 0.34, 0.22)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.12)


def build_gloom(spec: dict):
    # Rounder squat indigo body, chunky rust-red 4-lobed bulbous flower bud, 4 broad drooping curled leaves
    flush_c = (0.0, -0.04, 0.34)
    flush_r = (0.205, 0.185, 0.175)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"spot": "#ebd4b8", "leaf_dk": "#96361c", "bud": "#b84426"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.33), 0.250, 0.225, 0.195, "main", segs=12, rings=8)

    # 4-lobed chunky rust-red bulbous flower bud + 4 broad drooping curled rust-orange leaves
    body.tag = "head"
    with mat_slot(body, "matte"):
        leaf_angles = (38.0, 142.0, 212.0, 328.0)
        for k in range(4):
            ang = math.radians(45.0 + 90.0 * k)
            lx, ly = math.cos(ang) * 0.145, math.sin(ang) * 0.145
            body.sphere((lx, ly, 0.54), 0.155, 0.155, 0.120, "bud", segs=10, rings=6)
            body.sphere((lx * 1.42, ly * 1.42, 0.605), 0.042, 0.042, 0.024, "spot", segs=6, rings=4)
            body.sphere((lx * 0.95, ly * 1.55, 0.565), 0.028, 0.028, 0.020, "spot", segs=6, rings=4)
            # Broad drooping curled leaf clear of Joe's face
            ang_l = math.radians(leaf_angles[k])
            cx_l, sy_l = math.cos(ang_l), math.sin(ang_l)
            b = V((cx_l * 0.12, sy_l * 0.12, 0.49))
            m = V((cx_l * 0.31, sy_l * 0.31, 0.46))
            t = V((cx_l * 0.40, sy_l * 0.40, 0.28))
            curved_blade(body, b, m, t, 0.130, 0.135, 0.028, "hi", "leaf_dk")
        body.sphere((0.0, 0.0, 0.58), 0.105, 0.105, 0.085, "hi", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        stub_arm(body, side, tag, (0.22, -0.02, 0.32), (0.29, -0.06, 0.28), (0.34, -0.09, 0.24), 0.052, 0.040, "main", "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.125 * side, 0.0, 0.19), 0.052, 0.052),
                    ((0.125 * side, -0.03, 0.025), 0.044, 0.044),
                ],
                "main",
                segs=7,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.125, -0.055, 0.074, 0.115, 0.046, "main", "main")

    bones = mk_bones(
        hip_z=0.17,
        top_z=0.44,
        head=(0.0, 0.0, 0.68),
        arm_l=((0.22, -0.02, 0.32), (0.34, -0.09, 0.24)),
        leg_x=0.125,
        tail=((0.0, 0.19, 0.20), (0.0, 0.27, 0.18)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_oddish(spec: dict):
    # Plump round dark-indigo bulb body, 5 wide sweeping lush emerald leaves fanning outward like a crown, cute stubby round feet.
    flush_c = (0.0, -0.01, 0.29)
    flush_r = (0.260, 0.235, 0.220)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leaf_dk": "#2a7d34"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.76),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.28), 0.270, 0.245, 0.225, "main", segs=16, rings=10)

    # 5 wide sweeping lush emerald leaves fanning outward like a crown
    body.tag = "head"
    crown = V((0.0, 0.0, 0.48))
    with mat_slot(body, "matte"):
        body.sphere(crown, 0.090, 0.090, 0.055, "leaf_dk", segs=8, rings=4)
        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            path = [
                crown + V((ca * 0.04, sa * 0.04, 0.01)),
                crown + V((ca * 0.14, sa * 0.14, 0.17)),
                crown + V((ca * 0.28, sa * 0.28, 0.30)),
                crown + V((ca * 0.42, sa * 0.42, 0.28)),
                crown + V((ca * 0.50, sa * 0.50, 0.19)),
            ]
            leaf_tube(
                body,
                path,
                [0.055, 0.115, 0.135, 0.088, 0.014],
                [0.024, 0.028, 0.024, 0.016, 0.006],
                "leaf_dk",
                "leaf",
                trough=0.022,
                hint=(0.0, 0.0, 1.0),
                segs=10,
                samples=3,
            )

    # Cute stubby round feet planted cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.118, -0.025, 0.082, 0.110, 0.068, "main", None)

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
    # Squat indigo body, thick lush deeply-cupped 5-petal Rafflesia dome curving gently downward,
    # big round cream spots & sculpted hollow orange central flower cup.
    flush_c = (0.0, -0.01, 0.28)
    flush_r = (0.235, 0.215, 0.180)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"petal": "#d63b47", "petal_dk": "#a2222c", "spot": "#f6eedb", "bulb": "#d97b28", "bulb_dk": "#522808"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.27), 0.248, 0.225, 0.185, "main", segs=14, rings=8)

    # Thick, lush, deeply-cupped 5-petal Rafflesia dome curving gently downward
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.0, 0.44), 0.160, 0.160, 0.090, "main", segs=10, rings=5)
        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            # Keep front petals slightly higher so Joe's face stays 100% clear & well-lit
            drop = 0.04 if sa < -0.3 else 0.09
            path = [
                V((ca * 0.10, sa * 0.10, 0.55)),
                V((ca * 0.24, sa * 0.24, 0.57)),
                V((ca * 0.39, sa * 0.39, 0.53 - drop * 0.4)),
                V((ca * 0.52, sa * 0.52, 0.45 - drop)),
            ]
            leaf_tube(
                body,
                path,
                [0.145, 0.225, 0.235, 0.090],
                [0.055, 0.072, 0.064, 0.032],
                "petal_dk",
                "petal",
                trough=0.018,
                hint=(0.0, 0.0, 1.0),
                segs=10,
                samples=3,
            )
            # Big round flush cream spots along the curved petal dome
            for s_rad, s_ang, sr, sz in (
                (0.24, -0.18, 0.058, 0.605),
                (0.36, 0.16, 0.054, 0.570 - drop * 0.35),
                (0.23, 0.25, 0.044, 0.600),
                (0.41, -0.15, 0.042, 0.540 - drop * 0.55),
            ):
                sa2 = ang + s_ang
                body.sphere((math.cos(sa2) * s_rad, math.sin(sa2) * s_rad, sz), sr, sr, 0.026, "spot", segs=7, rings=4)

        # Sculpted hollow orange central flower cup (ring wall + recessed dark-brown pit)
        cup_rings = [
            core.ellipse_ring(0.0, 0.0, 0.54, 0.155, 0.155, 14),
            core.ellipse_ring(0.0, 0.0, 0.62, 0.165, 0.165, 14),
            core.ellipse_ring(0.0, 0.0, 0.67, 0.148, 0.148, 14),
            core.ellipse_ring(0.0, 0.0, 0.66, 0.105, 0.105, 14),
            core.ellipse_ring(0.0, 0.0, 0.59, 0.088, 0.088, 14),
        ]

        def _cup_pal(k, _i):
            return "bulb_dk" if k >= 3 else "bulb"

        body.loft(cup_rings, _cup_pal, closed=True, cap_start="bulb", cap_end="bulb_dk")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        stub_arm(body, side, tag, (0.21, -0.02, 0.26), (0.28, -0.06, 0.22), (0.33, -0.09, 0.18), 0.048, 0.036, "main", "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.125 * side, 0.0, 0.16), 0.050, 0.050),
                    ((0.125 * side, -0.03, 0.025), 0.044, 0.044),
                ],
                "main",
                segs=7,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.125, -0.055, 0.074, 0.115, 0.045, "main", "main")

    bones = mk_bones(
        hip_z=0.14,
        top_z=0.38,
        head=(0.0, 0.0, 0.66),
        arm_l=((0.21, -0.02, 0.26), (0.33, -0.09, 0.18)),
        leg_x=0.125,
        tail=((0.0, 0.19, 0.17), (0.0, 0.26, 0.15)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


CUSTOM_BUILDERS = {
    "clefablejoe": build_clefable,
    "vulpixjoe": build_vulpix,
    "jigglypuffjoe": build_jigglypuff,
    "wigglytuffjoe": build_wigglytuff,
    "zubatjoe": build_zubat,
    "golbatjoe": build_golbat,
    "oddishjoe": build_oddish,
    "gloomjoe": build_gloom,
    "vileplumejoe": build_vileplume,
}
